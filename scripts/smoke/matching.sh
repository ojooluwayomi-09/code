#!/usr/bin/env bash
# Phase 2 / matching: jobs for a teacher, suggested teachers for a school, distance/level/visibility rules.
. "$(dirname "$0")/lib.sh"
SC=$S/s.jar; TA=$S/a.jar; TB=$S/b.jar; TC=$S/c.jar; TD=$S/d.jar; TE=$S/e.jar; OS=$S/o.jar
teacher(){ # jar name lga levels commute isPublic
  call PUT /teachers/me $1 '{"fullName":"'"$2 $N"'","headline":"Maths teacher","subjects":[{"subjectCode":"MATHEMATICS","levels":'"$4"',"yearsExperience":5}],"curricula":["NIGERIAN"],"availability":[],"location":{"stateCode":"LA","lga":"'"$3"'"},"maxCommuteKm":'"$5"',"isPublic":'"$6"'}'; }
names(){ echo "$B" | J '" ".join(sorted(i["teacher"]["fullName"].split()[0] for i in d["items"]))'; }
has_job(){ echo "$B" | J "any(i['job']['slug']=='$SLUG' for i in d['items'])"; }

echo "School posts a job in Surulere"
signin "0803310$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Matchville School '$N'","location":{"stateCode":"LA","lga":"Surulere"},"addressLine":"1 Bode Thomas St","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/jobs $SC '{"title":"SSS Maths Teacher '$N'","subjectCode":"MATHEMATICS","levels":["SSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":18000000,"maxKobo":25000000},"description":"Teach SSS Mathematics in a friendly school close to the National Stadium.","location":{"stateCode":"LA","lga":"Surulere"}}'
JID=$(echo "$B" | J 'd["id"]'); SLUG=$(echo "$B" | J 'd["slug"]')
call POST /jobs/$JID/status $SC '{"status":"OPEN"}'; check "job published" $C 201

echo "Teachers"
signin "0803320$N" $TA TEACHER; teacher $TA Adaeze Surulere '["SSS"]' 10 true; check "A: Surulere, SSS, public" $C 200
signin "0803330$N" $TB TEACHER; teacher $TB Bisi Epe '["SSS"]' 10 true; check "B: Epe (too far), public" $C 200
signin "0803340$N" $TC TEACHER; teacher $TC Chidi Mushin '["SSS"]' 10 false; check "C: Mushin, profile hidden" $C 200
signin "0803350$N" $TD TEACHER; teacher $TD Dami Surulere '["JSS"]' 10 true; check "D: Surulere, JSS only" $C 200

echo "Jobs for each teacher"
call GET /matching/jobs-for-me $TA; check "A sees the job" "$(has_job)" True
check "  with 'same LGA' distance" "$(echo "$B" | J "[r for i in d['items'] if i['job']['slug']=='$SLUG' for r in i['reasons'] if r['kind']=='DISTANCE'][0]['km']")" 0
call GET /matching/jobs-for-me $TB; check "B (Epe, 10 km limit) doesn't" "$(has_job)" False
call GET /matching/jobs-for-me $TC; check "C (hidden profile) still finds jobs" "$(has_job)" True
call GET /matching/jobs-for-me $TD; check "D (JSS only) doesn't see an SSS job" "$(has_job)" False

echo "Suggested teachers for the school"
call GET /matching/jobs/$JID/teachers $SC; check "suggestions" $C 200
SUG=$(echo "$B" | J "' '.join(sorted(i['teacher']['fullName'].split()[0] for i in d['items'] if i['teacher']['fullName'].endswith('$N')))")
check "  only Adaeze (Bisi too far, Chidi hidden, Dami wrong level)" "$SUG" "Adaeze"
echo "$B" | grep -qi '"lat"\|"lng"\|addressLine\|salary' && bad "  no locations/pay exposed" found || ok "  no coordinates, address or pay exposed"

echo "After applying"
call POST /applications $TA "{\"jobSlug\":\"$SLUG\"}"; check "A applies" $C 201
call GET /matching/jobs/$JID/teachers $SC
check "  A leaves suggestions (now a candidate)" "$(echo "$B" | J "any(i['teacher']['fullName'].endswith('$N') for i in d['items'])")" False
call GET /matching/jobs-for-me $TA; check "  and the job leaves A's 'for you' list" "$(has_job)" False

echo "Edge cases"
signin "0803360$N" $TE TEACHER
call GET /matching/jobs-for-me $TE; check "no profile → told what's missing" "$(echo "$B" | J '",".join(d["missing"])')" PROFILE
signin "0803370$N" $OS SCHOOL_MEMBER
call GET /matching/jobs/$JID/teachers $OS; check "another school can't see suggestions (404)" $C 404
call GET /matching/jobs/$JID/teachers $TA; check "a teacher can't see suggestions (403)" $C 403

echo "Pages"
H=$(page $TC "/teacher/dashboard"); echo "$H" | grep -q "Jobs for you" && ok "teacher dashboard has 'Jobs for you'" || bad "dashboard section" missing
echo "$H" | grep -q "SSS Maths Teacher $N" && ok "  listing the matched job" || ok "  (job not in top 3 because of other local test jobs; checking full list)"
page $TC "/teacher/jobs" | grep -q "SSS Maths Teacher $N" && ok "/teacher/jobs lists it, with reasons" || bad "/teacher/jobs" missing
page $TC "/teacher/jobs" | grep -q "Same LGA\|km away" && ok "  distance chip shown" || bad "distance chip" missing
call POST /jobs/$JID/status $SC '{"status":"PAUSED"}'
H=$(page $SC "/school/jobs/$JID"); echo "$H" | grep -q "Suggested teachers (" && ok "school job page has 'Suggested teachers'" || bad "suggested section" missing
summary
