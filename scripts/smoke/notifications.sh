#!/usr/bin/env bash
# Phase 3 / notifications: in-app + email (Mailpit) + SMS (console) for the right people, preferences, dedupe.
. "$(dirname "$0")/lib.sh"
T=$S/t.jar; SC=$S/s.jar
TEMAIL=$(email_for "0803610$N"); SEMAIL=$(email_for "0803620$N")
: "${R2T_API_LOG:?Set R2T_API_LOG to the file the API logs to (SMS texts are read from it)}"
psql_q(){ docker exec r2t-dev-postgres-1 psql -U r2t -d r2t -tAc "$1"; }
mails(){ curl -s "$MAILPIT/api/v1/search?query=to%3A$1" | J 'str(d["messages_count"])+"|"+" ; ".join(m["Subject"] for m in d["messages"])'; }
wait_for(){ # cmd expected-substring → waits up to 20s
  for i in $(seq 1 20); do OUT=$(eval "$1"); echo "$OUT" | grep -q "$2" && return 0; sleep 1; done; return 1; }
kinds(){ call GET /notifications $1; echo "$B" | J '",".join(i["kind"] for i in d["items"])'; }

echo "Accounts (email confirmed at sign-up)"
signin "0803610$N" $T TEACHER
call GET /auth/me $T; check "teacher email confirmed" "$(echo "$B" | J 'd["email"]+" "+str(d["emailVerified"])')" "$TEMAIL True"
call PUT /teachers/me $T '{"fullName":"Amara Okafor '$N'","subjects":[{"subjectCode":"PHYSICS","levels":["SSS"],"yearsExperience":4}],"curricula":["NIGERIAN"],"availability":[],"location":{"stateCode":"LA","lga":"Kosofe"},"maxCommuteKm":12}'
check "teacher profile (Physics, Kosofe)" $C 200
signin "0803620$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Alertville College '$N'","location":{"stateCode":"LA","lga":"Kosofe"},"addressLine":"3 Ikorodu Road","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')

echo "New job → matching teacher"
call POST /schools/$SID/jobs $SC '{"title":"SSS Physics Teacher '$N'","subjectCode":"PHYSICS","levels":["SSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":17000000,"maxKobo":23000000},"description":"Teach SSS Physics with a good lab. Small classes and a supportive team.","location":{"stateCode":"LA","lga":"Kosofe"}}'
JID=$(echo "$B" | J 'd["id"]'); SLUG=$(echo "$B" | J 'd["slug"]'); call POST /jobs/$JID/status $SC '{"status":"OPEN"}'
wait_for "kinds $T" NEW_MATCHING_JOB && ok "teacher gets 'new job for you' in-app" || bad "new job alert" "$(kinds $T)"
wait_for "mails $TEMAIL" "New job for you" && ok "  and by email (Mailpit)" || bad "new job email" "$(mails $TEMAIL)"

echo "Application → school"
call POST /applications $T "{\"jobSlug\":\"$SLUG\"}"; AID=$(echo "$B" | J 'd["id"]'); check "teacher applies" $C 201
TID="(select \"teacherId\" from \"Application\" where id='$AID')"
wait_for "kinds $SC" APPLICATION_RECEIVED && ok "school gets 'new application' in-app" || bad "application alert" "$(kinds $SC)"
wait_for "mails $SEMAIL" "New application" && ok "  and by email" || bad "application email" "$(mails $SEMAIL)"
call GET /notifications/unread-count $SC; check "  unread count 1" "$(echo "$B" | J 'd["unread"]')" 1

echo "Interview invite → teacher: in-app + email + SMS"
call GET /applications/$AID $SC   # opens it (VIEWED → in-app only)
call POST /applications/$AID/transition $SC '{"to":"SHORTLISTED"}'
call POST /applications/$AID/transition $SC '{"to":"INTERVIEW"}'; check "invite to interview" $C 201
wait_for "kinds $T" INTERVIEW_INVITE && ok "teacher gets the invite in-app" || bad "invite in-app" "$(kinds $T)"
wait_for "mails $TEMAIL" "Interview invitation" && ok "  by email" || bad "invite email" "$(mails $TEMAIL)"
wait_for "grep -a 'console SMS' $LOG | grep -a '$N' | grep -a 'invites you to interview' | tail -1" "invites you" && ok "  and by SMS" || bad "invite SMS" missing
check "shortlist: no SMS (not a key moment)" "$(psql_q "select count(*) from \"Notification\" where kind='SHORTLISTED' and channel='SMS' and \"userId\"=$TID")" 0
check "viewed: in-app only" "$(psql_q "select string_agg(channel::text, ',') from \"Notification\" where kind='APPLICATION_VIEWED' and \"userId\"=$TID")" IN_APP

echo "Preferences"
call PUT /notifications/preferences $T '{"email":true,"sms":false}'; check "teacher turns SMS off" "$(echo "$B" | J 'd["sms"]')" False
call POST /applications/$AID/transition $SC '{"to":"OFFER"}'
wait_for "mails $TEMAIL" "job offer" && ok "offer still arrives by email" || bad "offer email" "$(mails $TEMAIL)"
check "  but no SMS" "$(psql_q "select count(*) from \"Notification\" where kind='OFFER' and channel='SMS' and \"userId\"=(select \"teacherId\" from \"Application\" where id='$AID')")" 0

echo "Teacher accepts → school hears"
call POST /applications/$AID/transition $T '{"to":"HIRED"}'
wait_for "kinds $SC" HIRED && ok "school gets 'accepted your offer'" || bad "hired alert" "$(kinds $SC)"
check "  delivered once (no duplicates)" "$(psql_q "select count(*) from \"Notification\" where kind='HIRED' and channel='IN_APP' and \"userId\" in (select \"userId\" from \"SchoolMember\" where \"schoolId\"='$SID')")" 1

echo "Read state"
call POST /notifications/read $SC; call GET /notifications/unread-count $SC; check "mark all read → 0 unread" "$(echo "$B" | J 'd["unread"]')" 0
check "no stuck or failed deliveries" "$(psql_q "select count(*) from \"Notification\" where status='FAILED' and address like '%$N%'")" 0

echo "Pages"
H=$(page $T "/teacher/dashboard"); echo "$H" | grep -q 'aria-label="Notifications, [0-9]* unread"' && ok "bell shows unread count" || bad "bell" missing
page $T "/notifications" | grep -q "Interview invitation" && ok "notifications page lists alerts" || bad "notifications page" missing
page $T "/account" | grep -q "Text messages for important moments" && ok "alert settings on account page" || bad "settings" missing
summary
