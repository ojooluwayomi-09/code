#!/usr/bin/env bash
# Phase 3 / reports: reporting a teacher profile, a job or a message; the rules; the admin review queue; dismissing.
# Needs the API built (uses `node apps/api/dist/cli/grant-admin.js` to make a reviewer).
. "$(dirname "$0")/lib.sh"
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
SC=$S/s.jar; T=$S/t.jar; RP=$S/rp.jar; AD=$S/admin.jar
kinds(){ call GET /notifications $1; echo "$B" | J '",".join(i["kind"] for i in d["items"])'; }
wait_for(){ for i in $(seq 1 20); do OUT=$(eval "$1"); echo "$OUT" | grep -q "$2" && return 0; sleep 1; done; return 1; }

echo "Setup"
signin "0803910$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Report Test College '$N'","location":{"stateCode":"LA","lga":"Ikeja"},"addressLine":"9 Allen Avenue","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/jobs $SC '{"title":"SSS Physics Teacher '$N'","subjectCode":"PHYSICS","levels":["SSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":15000000,"maxKobo":20000000},"description":"Teach SSS Physics with a well-equipped laboratory and supportive heads of department.","location":{"stateCode":"LA","lga":"Ikeja"}}'
JID=$(echo "$B" | J 'd["id"]'); JSLUG=$(echo "$B" | J 'd["slug"]'); call POST /jobs/$JID/status $SC '{"status":"OPEN"}'
signin "0803920$N" $T TEACHER
call PUT /teachers/me $T '{"fullName":"Tobi Bello '$N'","subjects":[{"subjectCode":"PHYSICS","levels":["SSS"]}],"curricula":["NIGERIAN"],"availability":[],"location":{"stateCode":"LA","lga":"Ikeja"}}'
call GET /teachers/me $T; TSLUG=$(echo "$B" | J 'd["profile"]["slug"]'); call GET /auth/me $T; TID=$(echo "$B" | J 'd["id"]')
call POST /applications $T "{\"jobSlug\":\"$JSLUG\"}"; AID=$(echo "$B" | J 'd["id"]'); check "teacher applies" $C 201
call POST /applications/$AID/conversation $SC; CID=$(echo "$B" | J 'd["id"]')
call POST /conversations/$CID/messages $SC '{"body":"To be considered, pay a N20,000 processing fee first."}'; MID=$(echo "$B" | J 'd["id"]'); check "school sends a message" $C 201
signin "0803930$N" $RP TEACHER

echo "Report buttons"
page $RP "/t/$TSLUG" | grep -q ">Report<" && ok "on the teacher's public profile" || bad "profile report button" missing
page $RP "/jobs/$JSLUG" | grep -q ">Report<" && ok "on the job page" || bad "job report button" missing
page $T "/messages/$CID" | grep -q ">Report<" && ok "on the school's message, for the teacher" || bad "message report button" missing
page $SC "/messages/$CID" | grep -q ">Report<" && bad "school sees Report on its own message" shown || ok "  not on your own messages"

echo "Reporting"
call POST /reports $T '{"targetType":"MESSAGE","target":"'$MID'","reason":"SCAM"}'; check "teacher reports the message" $C 201
call POST /reports $SC '{"targetType":"MESSAGE","target":"'$MID'","reason":"SPAM"}'; check "school can't report its own message (422)" $C 422
call POST /reports $RP '{"targetType":"MESSAGE","target":"'$MID'","reason":"SCAM"}'; check "someone outside the chat can't (404)" $C 404
call POST /reports $T '{"targetType":"JOB","target":"'$JSLUG'","reason":"OTHER"}'; check "'Something else' needs details (422)" $C 422
call POST /reports $T '{"targetType":"JOB","target":"'$JSLUG'","reason":"OTHER","details":"They asked for money before an interview"}'; check "teacher reports the job" $C 201
call POST /reports $T '{"targetType":"JOB","target":"'$JSLUG'","reason":"SPAM"}'; check "  only once (409)" $C 409
call POST /reports $SC '{"targetType":"JOB","target":"'$JSLUG'","reason":"FAKE"}'; check "school can't report its own job (422)" $C 422
call POST /reports $RP '{"targetType":"TEACHER","target":"'$TSLUG'","reason":"FAKE"}'; check "someone reports the teacher's profile" $C 201
call POST /reports $T '{"targetType":"TEACHER","target":"'$TSLUG'","reason":"FAKE"}'; check "teacher can't report themselves (422)" $C 422
call POST /reports $RP '{"targetType":"TEACHER","target":"no-such-teacher-'$N'","reason":"FAKE"}'; check "unknown profile (404)" $C 404
curl -s -o /dev/null -w '%{http_code}' -X POST "$API/reports" -H 'content-type: application/json' -H 'x-r2t-csrf: 1' -d '{"targetType":"TEACHER","target":"x","reason":"FAKE"}' | { read c; check "signed-out can't report (401)" $c 401; }

echo "Review queue (admins only)"
call GET /admin/reports $T; check "a teacher can't open it (403)" $C 403
signin "0803940$N" $AD TEACHER
(cd "$ROOT/apps/api" && node dist/cli/grant-admin.js "$(email_for 0803940$N)" >/dev/null) && ok "admin:grant" || bad "admin:grant" failed
call POST /auth/refresh $AD
call GET /admin/reports $AD; check "queue" $C 200
QUEUE=$B
check "  the scam message is urgent" "$(echo "$QUEUE" | J '[c["priority"] for c in d["items"] if c["targetId"]=="'$MID'"][0]')" HIGH
check "  urgent before normal" "$(echo "$QUEUE" | J 'str([c["priority"] for c in d["items"]] == sorted([c["priority"] for c in d["items"]]))')" True
check "  job shows with its school" "$(echo "$QUEUE" | J '[c["label"] for c in d["items"] if c["targetId"]=="'$JID'"][0]')" "SSS Physics Teacher $N at Report Test College $N"
check "  teacher profile listed" "$(echo "$QUEUE" | J '[c["label"] for c in d["items"] if c["targetId"]=="'$TID'"][0]')" "Tobi Bello $N"
call GET /admin/reports/message/$MID $AD; check "open the message case" $C 200
check "  full message shown" "$(echo "$B" | J 'str("processing fee" in d["content"])')" True
call GET /admin/reports/job/$JID $AD; check "  job case links to the job page" "$(echo "$B" | J 'd["link"]')" "/jobs/$JSLUG"
check "  reporter's details kept" "$(echo "$B" | J 'd["reports"][0]["details"]')" "They asked for money before an interview"
call GET /admin/reports/bogus/$JID $AD; check "unknown type (404)" $C 404

echo "Dismissing"
call POST /admin/reports/job/$JID/decision $AD '{"action":"DISMISS","note":"x"}'; check "a note is required (422)" $C 422
call POST /admin/reports/job/$JID/decision $AD '{"action":"DISMISS","note":"Fee is for uniform, explained to the teacher"}'; check "dismiss the job case" $C 200
check "  reports closed, decision recorded" "$(echo "$B" | J 'd["reports"][0]["status"]+" "+d["history"][0]["action"]')" "DISMISSED DISMISS"
call POST /admin/reports/job/$JID/decision $AD '{"action":"DISMISS","note":"again please"}'; check "  can't dismiss twice (409)" $C 409
call GET /admin/reports $AD; check "  gone from the queue" "$(echo "$B" | J 'str(any(c["targetId"]=="'$JID'" for c in d["items"]))')" False
wait_for "kinds $T" REPORT_REVIEWED && ok "  the reporter hears it was reviewed" || bad "reviewed alert" "$(kinds $T)"

echo "Hiding a message"
call POST /admin/reports/message/$MID/decision $AD '{"action":"HIDE","note":"Asking teachers for money"}'; check "hide the message" $C 200
check "  hidden, report acted on" "$(echo "$B" | J 'str(d["state"]["hidden"])+" "+d["reports"][0]["status"]')" "True ACTIONED"
wait_for "kinds $SC" CONTENT_HIDDEN && ok "  the sender is told it was hidden" || bad "hidden alert" "$(kinds $SC)"
call GET /conversations/$CID $T; check "  the teacher sees it removed" "$(echo "$B" | J 'str(d["messages"][0]["removed"])+" "+str("processing fee" in d["messages"][0]["body"])')" "True False"
call POST /admin/reports/message/$MID/decision $AD '{"action":"RESTORE","note":"Checking the restore path"}'; check "restore it" "$(echo "$B" | J 'str(d["state"]["hidden"])')" False
call GET /conversations/$CID $SC; check "  visible again" "$(echo "$B" | J 'str(d["messages"][0]["removed"])')" False
wait_for "kinds $SC" CONTENT_RESTORED && ok "  and told it's back" || bad "restored alert" "$(kinds $SC)"

echo "Hiding a job, then suspending its school"
call POST /admin/reports/job/$JID/decision $AD '{"action":"HIDE","note":"Second complaint came in"}'; check "hide the job" $C 200
check "  its page is gone (404)" "$(status_of /jobs/$JSLUG)" 404
call GET "/jobs/public?subjectCode=PHYSICS&limit=50" $RP; check "  off the jobs board" "$(echo "$B" | J 'str(any(j["slug"]=="'$JSLUG'" for j in d["items"]))')" False
call POST /admin/reports/job/$JID/decision $AD '{"action":"SUSPEND","note":"Confirmed scam school"}'; check "suspend the school" $C 200
check "  owner suspended" "$(echo "$B" | J 'str(d["state"]["suspendedAccounts"])+" "+",".join(d["allowedActions"])')" "1 RESTORE,REINSTATE"
call GET /auth/me $SC; check "  the owner is signed out at once (401)" $C 401
call POST /auth/refresh $SC; check "  and their sessions are ended (401)" $C 401
call POST /admin/reports/job/$JID/decision $AD '{"action":"REINSTATE","note":"Appeal: CAC documents checked"}'; check "reinstate" "$(echo "$B" | J 'str(d["state"]["suspendedAccounts"])+" "+str(d["state"]["hidden"])')" "0 True"
signin "0803910$N" $SC SCHOOL_MEMBER
call GET /auth/me $SC; check "  owner can sign in again" $C 200
call GET /jobs/$JID $SC; check "  the school sees its job is hidden" "$(echo "$B" | J 'str(d["hiddenByModeration"])')" True
page $SC "/school/jobs/$JID" | grep -q "has hidden this job" && ok "  with a notice on its job page" || bad "job hidden notice" missing

echo "Auto-hide after 3 separate reports"
TP=$S/tp.jar; TQ=$S/tq.jar
signin "0803950$N" $TP TEACHER; signin "0803960$N" $TQ TEACHER
call POST /reports $TP '{"targetType":"TEACHER","target":"'$TSLUG'","reason":"FAKE"}'
check "  2 reports: still public" "$(status_of /t/$TSLUG)" 200
call POST /reports $TQ '{"targetType":"TEACHER","target":"'$TSLUG'","reason":"FAKE"}'; check "third report" $C 201
check "  hidden automatically (404)" "$(status_of /t/$TSLUG)" 404
wait_for "kinds $T" CONTENT_HIDDEN && ok "  the teacher is told it's under review" || bad "auto-hide alert" "$(kinds $T)"
page $T "/teacher/profile" | grep -q "Your profile is hidden" && ok "  with a notice on their profile page" || bad "profile notice" missing
call GET /admin/reports/teacher/$TID $AD; check "  recorded as automatic" "$(echo "$B" | J 'd["history"][0]["action"]+" "+str(d["history"][0]["automatic"])')" "AUTO_HIDE True"
call POST /admin/reports/teacher/$TID/decision $AD '{"action":"DISMISS","note":"Profile is genuine"}'; check "dismiss" $C 200
check "  public again" "$(status_of /t/$TSLUG)" 200

echo "Admin pages"
page $AD "/admin" | grep -q "Review team" && ok "admin home" || bad "admin home" missing
page $AD "/admin/reports" | grep -q "Reports (" && ok "reports queue page" || bad "queue page" missing
page $AD "/admin/reports/message/$MID" | grep -q "History" && ok "case page" || bad "case page" missing
page $AD "/admin/reports/message/$MID" | grep -q "processing fee" && ok "  shows the reported message" || bad "case content" missing
check "a teacher can't open the admin pages" "$(status_of /admin/reports $T)" 307
summary
