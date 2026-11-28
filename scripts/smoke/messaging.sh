#!/usr/bin/env bash
# Phase 3 / messages: one chat per application, access, contacts hidden before interview, polling, unread, read-only after decline.
. "$(dirname "$0")/lib.sh"
SC=$S/s.jar; T=$S/t.jar; T2=$S/t2.jar; O=$S/o.jar
profile(){ call PUT /teachers/me $1 '{"fullName":"'"$2 $N"'","subjects":[{"subjectCode":"BIOLOGY","levels":["SSS"]}],"curricula":["NIGERIAN"],"availability":[],"location":{"stateCode":"LA","lga":"Ikeja"}}'; }

echo "Setup"
signin "0803810$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Chatwell College '$N'","location":{"stateCode":"LA","lga":"Ikeja"},"addressLine":"4 Obafemi Awolowo Way","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/jobs $SC '{"title":"SSS Biology Teacher '$N'","subjectCode":"BIOLOGY","levels":["SSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":15000000,"maxKobo":20000000},"description":"Teach SSS Biology in a school with a brand new laboratory and small classes.","location":{"stateCode":"LA","lga":"Ikeja"}}'
JID=$(echo "$B" | J 'd["id"]'); SLUG=$(echo "$B" | J 'd["slug"]'); call POST /jobs/$JID/status $SC '{"status":"OPEN"}'
signin "0803820$N" $T TEACHER; profile $T "Efe Okoro"
call POST /applications $T "{\"jobSlug\":\"$SLUG\"}"; AID=$(echo "$B" | J 'd["id"]'); check "teacher applies" $C 201
signin "0803830$N" $T2 TEACHER; profile $T2 "Funmi Ade"
call POST /applications $T2 "{\"jobSlug\":\"$SLUG\"}"; AID2=$(echo "$B" | J 'd["id"]')
signin "0803840$N" $O SCHOOL_MEMBER

echo "Opening a conversation"
call POST /applications/$AID/conversation $T; check "teacher opens it" $C 200; CID=$(echo "$B" | J 'd["id"]')
call POST /applications/$AID/conversation $SC; check "school opens the same one" "$(echo "$B" | J 'd["id"]')" "$CID"
call POST /applications/$AID/conversation $O; check "another school can't (404)" $C 404
call GET /conversations/$CID $T2; check "another teacher can't read it (404)" $C 404

echo "Before the interview: contacts hidden"
call POST /conversations/$CID/messages $SC '{"body":"Hi Efe! Thanks for applying. Call 0803 555 1234 or email head@chatwell.ng"}'; check "school sends" $C 201
check "  phone and email hidden" "$(echo "$B" | J 'str(d["masked"])+" "+str("0803" in d["body"] or "@" in d["body"])')" "True False"
call GET /conversations/unread-count $T; check "teacher has 1 unread" "$(echo "$B" | J 'd["unread"]')" 1
call GET /conversations $T; check "  inbox shows the school and job" "$(echo "$B" | J 'd["items"][0]["counterpart"]["name"]+" | "+d["items"][0]["job"]["title"]')" "Chatwell College $N | SSS Biology Teacher $N"
call GET /conversations/$CID $T; check "teacher opens the chat" "$(echo "$B" | J 'str(len(d["messages"]))+" "+str(d["masksContacts"])+" "+d["mySide"]')" "1 True TEACHER"
call GET /conversations/unread-count $T; check "  now read" "$(echo "$B" | J 'd["unread"]')" 0
FIRST_AT=$(curl -s -b $T "$API/conversations/$CID" -H 'x-r2t-csrf: 1' | J 'd["messages"][-1]["at"]')
call POST /conversations/$CID/messages $T '{"body":"Thank you! I am available on Monday."}'; check "teacher replies" $C 201
call GET "/conversations/$CID/messages?after=$FIRST_AT" $SC; check "school's poll returns just the new message" "$(echo "$B" | J '",".join(m["body"] for m in d["messages"])')" "Thank you! I am available on Monday."

echo "From the interview: contacts allowed"
call GET /applications/$AID $SC
call POST /applications/$AID/transition $SC '{"to":"SHORTLISTED"}'; call POST /applications/$AID/transition $SC '{"to":"INTERVIEW"}'
call POST /conversations/$CID/messages $SC '{"body":"Great. Call me on 0803 555 1234 to confirm."}'
check "phone number kept after interview invite" "$(echo "$B" | J 'str(d["masked"])+" "+str("0803 555 1234" in d["body"])')" "False True"

echo "Read-only after the application ends"
call POST /applications/$AID2/conversation $SC; CID2=$(echo "$B" | J 'd["id"]')
call POST /conversations/$CID2/messages $SC '{"body":"Hello Funmi"}'; check "school messages the second candidate" $C 201
call POST /applications/$AID2/transition $SC '{"to":"REJECTED"}'
call POST /conversations/$CID2/messages $SC '{"body":"one more thing"}'; check "no new messages after decline (409)" $C 409
call GET /conversations/$CID2 $T2; check "  but the history can still be read" "$(echo "$B" | J 'str(d["canSend"])+" "+str(len(d["messages"]))')" "False 1"
call POST /conversations/$CID/messages $SC '{"body":""}'; check "empty message rejected (422)" $C 422

echo "Pages"
check "inbox page" $(status_of /messages $T) 200
page $T "/messages/$CID" | grep -q "Thank you! I am available on Monday." && ok "conversation page shows the messages" || bad "conversation page" missing
page $T "/teacher/applications" | grep -q "Message school" && ok "tracker has 'Message school'" || bad "tracker button" missing
page $SC "/school/applications/$AID" | grep -q "Message teacher" && ok "candidate page has 'Message teacher'" || bad "candidate button" missing
page $T "/teacher/dashboard" | grep -q 'aria-label="Messages' && ok "header has Messages" || bad "header link" missing
summary
