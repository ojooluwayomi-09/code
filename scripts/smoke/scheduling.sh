#!/usr/bin/env bash
# Phase 3 / interview booking: school offers times, teacher books, calendar file, upcoming list, alerts, cancel + re-offer.
. "$(dirname "$0")/lib.sh"
SC=$S/s.jar; T=$S/t.jar; O=$S/o.jar
iso(){ python3 -c "import datetime,sys; print((datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=float(sys.argv[1]))).replace(minute=0,second=0,microsecond=0).strftime('%Y-%m-%dT%H:%M:%SZ'))" "$1"; }
kinds(){ call GET /notifications $1; echo "$B" | J '",".join(i["kind"] for i in d["items"])'; }
wait_for(){ for i in $(seq 1 20); do OUT=$(eval "$1"); echo "$OUT" | grep -q "$2" && return 0; sleep 1; done; return 1; }

echo "Setup"
signin "0803910$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Interview Hall School '$N'","location":{"stateCode":"LA","lga":"Ikeja"},"addressLine":"8 Allen Avenue","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/jobs $SC '{"title":"SSS Chemistry Teacher '$N'","subjectCode":"CHEMISTRY","levels":["SSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":16000000,"maxKobo":22000000},"description":"Teach SSS Chemistry with a well equipped lab and a supportive science department.","location":{"stateCode":"LA","lga":"Ikeja"}}'
JID=$(echo "$B" | J 'd["id"]'); SLUG=$(echo "$B" | J 'd["slug"]'); call POST /jobs/$JID/status $SC '{"status":"OPEN"}'
signin "0803920$N" $T TEACHER
call PUT /teachers/me $T '{"fullName":"Gbenga Ola '$N'","subjects":[{"subjectCode":"CHEMISTRY","levels":["SSS"]}],"curricula":[],"availability":[],"location":{"stateCode":"LA","lga":"Ikeja"}}'
call POST /applications $T "{\"jobSlug\":\"$SLUG\"}"; AID=$(echo "$B" | J 'd["id"]'); check "teacher applies" $C 201
signin "0803930$N" $O SCHOOL_MEMBER

echo "Offering times"
call GET /applications/$AID/interview $SC; check "no interview yet, can't offer before the interview stage" "$(echo "$B" | J 'str(d["interview"])+" "+str(d["canPropose"])')" "None False"
call GET /applications/$AID $SC; call POST /applications/$AID/transition $SC '{"to":"SHORTLISTED"}'; call POST /applications/$AID/transition $SC '{"to":"INTERVIEW"}'
call GET /applications/$AID/interview $SC; check "at interview stage the school can offer times" "$(echo "$B" | J 'd["canPropose"]')" True
S1=$(iso 26); S2=$(iso 50)
call POST /applications/$AID/interview $T "{\"mode\":\"IN_PERSON\",\"durationMinutes\":30,\"location\":\"8 Allen Avenue\",\"slots\":[\"$S1\"]}"; check "teacher can't offer times (409)" $C 409
call POST /applications/$AID/interview $SC "{\"mode\":\"IN_PERSON\",\"durationMinutes\":30,\"location\":\"8 Allen Avenue\",\"slots\":[\"$(iso 0.2)\"]}"; check "a time less than an hour away is rejected (422)" $C 422
call POST /applications/$AID/interview $SC "{\"mode\":\"VIDEO\",\"durationMinutes\":30,\"slots\":[\"$S1\"]}"; check "video needs a link (422)" $C 422
call POST /applications/$AID/interview $SC "{\"mode\":\"IN_PERSON\",\"durationMinutes\":45,\"location\":\"8 Allen Avenue, Ikeja\",\"notes\":\"Bring a short demo lesson.\",\"slots\":[\"$S1\",\"$S2\"]}"
check "school offers two times" "$(echo "$B" | J 'd["status"]+" "+str(len(d["slots"]))')" "PROPOSED 2"
IID=$(echo "$B" | J 'd["id"]'); SLOT2=$(echo "$B" | J 'd["slots"][1]["id"]'); SLOT1=$(echo "$B" | J 'd["slots"][0]["id"]')
call GET /applications/$AID/interview $O; check "another school can't see it (404)" $C 404
wait_for "kinds $T" INTERVIEW_TIMES && ok "teacher alerted: pick a time" || bad "times alert" "$(kinds $T)"

echo "Booking"
call POST /interviews/$IID/book $SC "{\"slotId\":\"$SLOT2\"}"; check "school can't book for the teacher (409)" $C 409
call POST /interviews/$IID/book $T "{\"slotId\":\"$SLOT2\"}"; check "teacher picks the second time" "$(echo "$B" | J 'd["status"]')" BOOKED
call POST /interviews/$IID/book $T "{\"slotId\":\"$SLOT1\"}"; check "can't book twice (409)" $C 409
call POST /applications/$AID/interview $SC "{\"mode\":\"PHONE\",\"durationMinutes\":30,\"slots\":[\"$(iso 72)\"]}"; check "can't offer new times while booked (409)" $C 409
wait_for "kinds $SC" INTERVIEW_BOOKED && ok "school alerted: interview booked" || bad "booked alert" "$(kinds $SC)"
CT=$(curl -s -o $S/i.ics -w '%{content_type}' -b $T "$API/interviews/$IID/calendar.ics")
echo "$CT" | grep -q "text/calendar" && grep -q "BEGIN:VEVENT" $S/i.ics && ok "Add to calendar file (.ics)" || bad "calendar" "$CT"
grep -q "LOCATION:8 Allen Avenue\\\\, Ikeja" $S/i.ics && ok "  with the address" || bad "ics location" "$(grep LOCATION $S/i.ics)"
call GET /interviews/upcoming $T; check "upcoming (teacher)" "$(echo "$B" | J 'any(i["id"]=="'$IID'" for i in d["items"])')" True
call GET /interviews/upcoming $SC; check "upcoming (school)" "$(echo "$B" | J 'any(i["id"]=="'$IID'" and i["withName"]=="Gbenga Ola '$N'" for i in d["items"])')" True

echo "Cancel and re-offer"
call POST /interviews/$IID/cancel $T '{"reason":"Clash with WAEC invigilation"}'; check "teacher cancels" "$(echo "$B" | J 'd["status"]+"/"+d["cancelledBy"]')" "CANCELLED/TEACHER"
wait_for "kinds $SC" INTERVIEW_CANCELLED && ok "school alerted: cancelled" || bad "cancel alert" "$(kinds $SC)"
call POST /applications/$AID/interview $SC "{\"mode\":\"PHONE\",\"durationMinutes\":30,\"slots\":[\"$(iso 75)\"]}"; check "school offers a new time" "$(echo "$B" | J 'd["status"]+" "+str(d["id"]!="'$IID'")')" "PROPOSED True"

echo "Pages"
check "candidate page" $(status_of /school/applications/$AID $SC) 200
check "teacher tracker" $(status_of /teacher/applications $T) 200
check "teacher dashboard" $(status_of /teacher/dashboard $T) 200
summary
