#!/usr/bin/env bash
# Phase 2 / jobs: posting, permissions, lifecycle, jobs board, pay guidance, public pages.
. "$(dirname "$0")/lib.sh"
SC=$S/s.jar; T=$S/t.jar; O=$S/o.jar
YESTERDAY=$(TZ=Africa/Lagos date -d yesterday +%F); NEXTMONTH=$(TZ=Africa/Lagos date -d '+30 days' +%F)
JOB='{"title":"SSS Mathematics Teacher '$N'","subjectCode":"MATHEMATICS","levels":["SSS"],"curricula":["NIGERIAN","BRITISH"],"employmentType":"FULL_TIME","salary":{"minKobo":18000000,"maxKobo":25000000},"description":"Teach SSS1 to SSS3 Mathematics and prepare students for WAEC and IGCSE exams.","location":{"stateCode":"LA","lga":"Surulere"},"closesAt":"'$NEXTMONTH'"}'
pay(){ echo "$B" | python3 -c 'import sys,json; d=json.load(sys.stdin); print("    → {} ({} jobs): NGN {:,} - {:,}, middle {:,}".format(d["source"], d["sampleSize"], d["p25Kobo"]//100, d["p75Kobo"]//100, d["p50Kobo"]//100))'; }

echo "School setup"
signin "0803150$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Bright Future College '$N'","location":{"stateCode":"LA","lga":"Surulere"},"addressLine":"12 Adeniran Ogunsanya St","curricula":["NIGERIAN"],"levels":["SSS"]}'
check "create school" $C 201; SID=$(echo "$B" | J 'd["id"]')

echo "Pay guidance"
call GET "/salary-benchmarks?subjectCode=MATHEMATICS&level=SSS&stateCode=LA" $SC; check "typical pay (public)" $C 200; pay
call GET "/salary-benchmarks?subjectCode=NOPE&level=SSS&stateCode=LA" $SC; check "unknown subject rejected (422)" $C 422

echo "Draft"
call POST /schools/$SID/jobs $SC "$JOB"; check "create job (draft)" $C 201
JID=$(echo "$B" | J 'd["id"]'); SLUG=$(echo "$B" | J 'd["slug"]')
call GET /jobs/public/$SLUG $SC; check "  draft isn't public (404)" $C 404
call POST /schools/$SID/jobs $SC '{"title":"x"}'; check "incomplete job rejected (422)" $C 422
call POST /schools/$SID/jobs $SC "${JOB/18000000/30000000}"; check "upside-down salary rejected (422)" $C 422

echo "Permissions"
signin "0803160$N" $T TEACHER
call POST /schools/$SID/jobs $T "$JOB"; check "teacher can't post jobs (403)" $C 403
signin "0803170$N" $O SCHOOL_MEMBER
call GET /jobs/$JID $O; check "another school can't see it (404)" $C 404
call POST /jobs/$JID/status $O '{"status":"OPEN"}'; check "another school can't publish it (404)" $C 404

echo "Publish"
call POST /jobs/$JID/status $SC '{"status":"OPEN"}'; check "publish" $C 201
call GET /jobs/public/$SLUG $T; check "public job" $C 200; check "  accepting applications" "$(echo "$B" | J 'd["acceptingApplications"]')" True
echo "$B" | grep -q "Adeniran" && bad "  street address hidden" found || ok "  street address hidden"
call GET "/jobs/public?subjectCode=MATHEMATICS&lga=Surulere" $T; echo "$B" | grep -q "$SLUG" && ok "on the jobs board (filtered)" || bad "on the board" missing
call GET "/jobs/public?subjectCode=PHYSICS" $T; echo "$B" | grep -q "$SLUG" && bad "subject filter" found || ok "subject filter excludes it"

echo "Lifecycle"
call PUT /jobs/$JID $SC "${JOB/\"$NEXTMONTH\"/\"$YESTERDAY\"}"; check "open job can't get a past closing date (422)" $C 422
call POST /jobs/$JID/status $SC '{"status":"PAUSED"}'; check "pause" $C 201
call GET /jobs/public/$SLUG $T; check "  page still works, not accepting" "$(echo "$B" | J 'd["acceptingApplications"]')" False
call POST /jobs/$JID/status $SC '{"status":"OPEN"}'; check "reopen" $C 201
call POST /jobs/$JID/status $SC '{"status":"FILLED"}'; check "mark filled" $C 201
call POST /jobs/$JID/status $SC '{"status":"OPEN"}'; check "filled is final (409)" $C 409
call PUT /jobs/$JID $SC "$JOB"; check "filled job can't be edited (409)" $C 409

echo "Pages"
LIVE=$(curl -s "$API/jobs/public?limit=1" | J 'd["items"][0]["slug"] if d["items"] else ""')
check "jobs board page" $(status_of "/jobs") 200
[ -n "$LIVE" ] && { page "" "/jobs/$LIVE" | grep -q '"@type":"JobPosting"' && ok "open job page has Google for Jobs data" || bad "JobPosting data" missing; }
H=$(page "" "/jobs/$SLUG"); echo "$H" | grep -q 'no longer accepting' && ok "filled job page says it's closed" || bad "closed notice" missing
echo "$H" | grep -q 'noindex' && ok "  and is hidden from search engines" || bad "noindex" missing
check "unknown job page (404)" $(status_of "/jobs/nope-0000") 404
check "school jobs page" $(status_of /school/jobs $SC) 200
check "post-a-job page" $(status_of /school/jobs/new $SC) 200
check "manage-job page" $(status_of /school/jobs/$JID $SC) 200
summary
