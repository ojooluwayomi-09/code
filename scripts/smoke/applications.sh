#!/usr/bin/env bash
# Phase 2 / applications: apply, tracker, school pipeline, notes, contact unlock, auto-decline via the event outbox.
. "$(dirname "$0")/lib.sh"
profile(){ call PUT /teachers/me $1 '{"fullName":"'"$2"'","headline":"Maths teacher","subjects":[{"subjectCode":"MATHEMATICS","levels":["SSS"],"yearsExperience":6}],"curricula":["NIGERIAN"],"availability":[{"weekday":1,"startMin":480,"endMin":960}],"location":{"stateCode":"LA","lga":"Ikeja"},"salary":{"minKobo":18000000,"maxKobo":24000000},"maxCommuteKm":10}'; }
transition(){ call POST /applications/$2/transition $1 "{\"to\":\"$3\"}"; }
psql(){ docker exec r2t-dev-postgres-1 psql -U r2t -d r2t -tAc "$1"; }

SC=$S/s.jar; TA=$S/ta.jar; TB=$S/tb.jar; TC=$S/tc.jar; OS=$S/os.jar

echo "Setup: school posts a job"
signin "0803210$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Lagoon Prep '$N'","location":{"stateCode":"LA","lga":"Ikeja"},"addressLine":"5 Allen Avenue","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/jobs $SC '{"title":"SSS Maths Teacher '$N'","subjectCode":"MATHEMATICS","levels":["SSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":18000000,"maxKobo":25000000},"description":"Teach SSS Mathematics and prepare students for WAEC with a supportive team.","location":{"stateCode":"LA","lga":"Ikeja"}}'
JID=$(echo "$B" | J 'd["id"]'); SLUG=$(echo "$B" | J 'd["slug"]')
call POST /jobs/$JID/status $SC '{"status":"OPEN"}'; check "job published" $C 201

echo "Applying"
signin "0803220$N" $TA TEACHER
call POST /applications $TA "{\"jobSlug\":\"$SLUG\"}"; check "no profile yet → can't apply (422)" $C 422
check "  code PROFILE_INCOMPLETE" "$(echo "$B" | J 'd["code"]')" PROFILE_INCOMPLETE
profile $TA "Amara Okafor"; check "teacher saves profile" $C 200
call POST /applications $TA "{\"jobSlug\":\"$SLUG\",\"coverNote\":\"Six years of WAEC prep in Ikeja.\"}"; check "apply" $C 201
AID=$(echo "$B" | J 'd["id"]')
check "  status APPLIED, can withdraw" "$(echo "$B" | J 'd["status"]+":"+",".join(d["nextActions"])')" "APPLIED:WITHDRAWN"
call POST /applications $TA "{\"jobSlug\":\"$SLUG\"}"; check "apply twice → 409" $C 409
call POST /applications $SC "{\"jobSlug\":\"$SLUG\"}"; check "school account can't apply (403)" $C 403
call POST /applications $TA '{"jobSlug":"no-such-job"}'; check "unknown job → 409 not accepting" $C 409

echo "School reviews"
call GET /schools/$SID/application-counts $SC; check "counts: 1 total, 1 new" "$(echo "$B" | J 'str(d["counts"]["'$JID'"])')" "{'total': 1, 'unseen': 1}"
call GET /jobs/$JID/applications $SC; check "candidate list" "$(echo "$B" | J 'len(d["items"])')" 1
echo "$B" | grep -qi "salary\|minKobo" && bad "list shows no pay" found || ok "list shows no pay details"
call GET /applications/$AID $SC; check "open candidate" $C 200
check "  → marked VIEWED" "$(echo "$B" | J 'd["status"]')" VIEWED
check "  pay shared with applied-to school" "$(echo "$B" | J 'd["teacher"]["salary"]["minKobo"]')" 18000000
check "  no phone before interview" "$(echo "$B" | J 'd["contactPhone"]')" None
call GET /applications/mine $TA; check "teacher sees Viewed" "$(echo "$B" | J 'd["items"][0]["status"]')" VIEWED

echo "Permissions"
signin "0803230$N" $OS SCHOOL_MEMBER
call GET /applications/$AID $OS; check "other school can't open it (404)" $C 404
transition $OS $AID SHORTLISTED; check "other school can't move it (404)" $C 404
call GET /jobs/$JID/applications $OS; check "other school can't list candidates (404)" $C 404
transition $TA $AID SHORTLISTED; check "teacher can't shortlist themself (409)" $C 409
transition $SC $AID OFFER; check "school can't skip stages (409)" $C 409

echo "Pipeline"
transition $SC $AID SHORTLISTED; check "shortlist" $C 201
transition $SC $AID INTERVIEW; check "invite to interview" $C 201
call GET /applications/$AID $SC; echo "$(echo "$B" | J 'd["contactPhone"]')" | grep -q "^+234" && ok "  phone visible from interview" || bad "phone" "$(echo "$B" | J 'd["contactPhone"]')"
call POST /applications/$AID/notes $SC '{"body":"Great demo lesson"}'; check "add private note" $C 201
call GET /applications/mine $TA; echo "$B" | grep -q "Great demo" && bad "notes hidden from teacher" found || ok "notes hidden from teacher"

echo "Other candidates"
signin "0803240$N" $TB TEACHER; profile $TB "Bola Ade"
call POST /applications $TB "{\"jobSlug\":\"$SLUG\"}"; BID=$(echo "$B" | J 'd["id"]'); check "teacher B applies" $C 201
signin "0803250$N" $TC TEACHER; profile $TC "Chidi Eze"
call POST /applications $TC "{\"jobSlug\":\"$SLUG\"}"; CID=$(echo "$B" | J 'd["id"]')
transition $TC $CID WITHDRAWN; check "teacher C withdraws" $C 201
transition $TC $CID APPLIED; check "  withdrawn is final (409)" $C 409

echo "Hire"
transition $SC $AID OFFER; check "make offer" $C 201
call GET /applications/mine $TA; check "teacher can accept or withdraw" "$(echo "$B" | J '",".join(sorted(d["items"][0]["nextActions"]))')" "HIRED,WITHDRAWN"
transition $TA $AID HIRED; check "teacher accepts offer → HIRED" $C 201

echo "Job filled → others declined automatically (via the event outbox)"
call POST /jobs/$JID/status $SC '{"status":"FILLED"}'; check "mark job filled" $C 201
for i in $(seq 1 20); do
  call GET /applications/mine $TB; ST=$(echo "$B" | J 'd["items"][0]["status"]')
  [ "$ST" = REJECTED ] && break; sleep 1
done
check "teacher B declined automatically" "$ST" REJECTED
check "  reason shown: job filled" "$(echo "$B" | J 'd["items"][0]["timeline"][-1]["reason"]')" JOB_FILLED
call GET /applications/mine $TA; check "hired teacher stays HIRED" "$(echo "$B" | J 'd["items"][0]["status"]')" HIRED
call GET /applications/mine $TC; check "withdrawn stays WITHDRAWN" "$(echo "$B" | J 'd["items"][0]["status"]')" WITHDRAWN
sleep 2
check "outbox: every event delivered" "$(psql "select count(*) from \"OutboxEvent\" where \"publishedAt\" is null")" 0
check "outbox: no failed deliveries" "$(psql "select count(*) from \"OutboxEvent\" where \"lastError\" is not null")" 0
echo "    → events for this run: $(psql "select string_agg(name || ' x' || c, ', ') from (select name, count(*) c from \"OutboxEvent\" where \"createdAt\" > now() - interval '10 minutes' group by name) t")"
signin "0803260$N" $S/td.jar TEACHER; profile $S/td.jar "Dayo Bello"
call POST /applications $S/td.jar "{\"jobSlug\":\"$SLUG\"}"; check "can't apply to a filled job (409)" $C 409

echo "Pages"
H=$(page $TA "/teacher/applications"); echo "$H" | grep -q "SSS Maths Teacher $N" && ok "teacher tracker page lists the job" || bad "tracker page" missing
echo "$H" | grep -q 'aria-current="step"' && ok "  shows stage progress" || bad "stage progress" missing
H=$(page $TA "/jobs/$SLUG"); echo "$H" | grep -q "You applied on" && ok "job page shows 'You applied'" || bad "job page applied state" missing
H=$(page "" "/jobs/$SLUG"); echo "$H" | grep -q "no longer accepting" && ok "filled job page (signed out) says closed" || bad "closed notice" missing
H=$(page $SC "/school/jobs/$JID"); echo "$H" | grep -q "Candidates (3)" && ok "manage-job page lists 3 candidates" || bad "candidates section" "$(echo "$H" | grep -o 'Candidates ([0-9]*)')"
H=$(page $SC "/school/applications/$AID"); echo "$H" | grep -q "Great demo lesson" && ok "candidate page shows notes" || bad "candidate page" missing
echo "$H" | grep -q 'tel:+234' && ok "  and the phone number" || bad "phone on page" missing
H=$(page $SC "/school/jobs"); echo "$H" | grep -q "3 applicants" && ok "jobs list shows applicant count" || bad "applicant count" missing
signin "0803270$N" $S/te.jar TEACHER
H=$(curl -s -b $S/te.jar "$W/jobs/$(curl -s "$API/jobs/public?limit=1" | J 'd["items"][0]["slug"]')"); echo "$H" | grep -q "Apply now" && ok "open job page shows Apply to a teacher" || bad "apply panel" missing
H=$(curl -s "$W/jobs/$(curl -s "$API/jobs/public?limit=1" | J 'd["items"][0]["slug"]')"); echo "$H" | grep -q "Sign in to apply" && ok "  and 'Sign in to apply' when signed out" || bad "signed-out CTA" missing

summary
