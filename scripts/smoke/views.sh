#!/usr/bin/env bash
# Phase 2 / view counters: once per viewer per day, schools counted, bots and own views ignored.
. "$(dirname "$0")/lib.sh"
SC=$S/s.jar; TA=$S/a.jar; TB=$S/b.jar; OS=$S/o.jar
CHROME='Mozilla/5.0 (Linux; Android 13; TECNO KI5k) AppleWebKit/537.36 Chrome/119.0 Mobile Safari/537.36'
FIREFOX='Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0'
visit(){ curl -s -o /dev/null -w '%{http_code}' -A "$2" ${3:+-b $3} "$W$1"; }   # path ua [jar]

echo "Setup"
signin "0803410$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Viewhill School '$N'","location":{"stateCode":"LA","lga":"Ikeja"},"addressLine":"2 Allen Avenue","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/jobs $SC '{"title":"SSS Biology Teacher '$N'","subjectCode":"BIOLOGY","levels":["SSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":15000000,"maxKobo":20000000},"description":"Teach SSS Biology with a well-equipped lab and small class sizes.","location":{"stateCode":"LA","lga":"Ikeja"}}'
JID=$(echo "$B" | J 'd["id"]'); JSLUG=$(echo "$B" | J 'd["slug"]'); call POST /jobs/$JID/status $SC '{"status":"OPEN"}'
signin "0803420$N" $TA TEACHER
call PUT /teachers/me $TA '{"fullName":"Ife Adeyemi '$N'","subjects":[{"subjectCode":"BIOLOGY","levels":["SSS"]}],"curricula":["NIGERIAN"],"availability":[],"location":{"stateCode":"LA","lga":"Ikeja"}}'
SLUG=$(echo "$B" | J 'd["slug"]'); check "teacher profile" $C 200

echo "Profile views"
check "visitor 1 views the profile" $(visit "/t/$SLUG" "$CHROME") 200
visit "/t/$SLUG" "$CHROME" >/dev/null                                  # same visitor again, same day
visit "/t/$SLUG" "$FIREFOX" >/dev/null                                 # a different visitor
visit "/t/$SLUG" "Mozilla/5.0 (compatible; Googlebot/2.1)" >/dev/null  # crawler
visit "/t/$SLUG" "$CHROME" $TA >/dev/null                              # the teacher themself
visit "/t/$SLUG" "$CHROME" $SC >/dev/null                              # a school
sleep 2
call GET /analytics/teachers/me $TA
check "3 views: 2 visitors + 1 school (repeat, crawler and self ignored)" "$(echo "$B" | J 'd["last7Days"]')" 3
check "  1 school this month" "$(echo "$B" | J 'd["schoolsLast30Days"]')" 1

echo "Job views"
visit "/jobs/$JSLUG" "$CHROME" >/dev/null
visit "/jobs/$JSLUG" "$CHROME" $TA >/dev/null
visit "/jobs/$JSLUG" "$CHROME" $SC >/dev/null                          # the school's own job: ignored
visit "/jobs/$JSLUG" "WhatsApp/2.23.20.0" >/dev/null                    # link preview: ignored
sleep 2
call GET /schools/$SID/job-views $SC; check "job views for the school" $C 200
check "  2 views (own school and link preview ignored)" "$(echo "$B" | J "d['stats']['$JID']['total']")" 2
signin "0803430$N" $OS SCHOOL_MEMBER
call GET /schools/$SID/job-views $OS; check "another school can't see them (404)" $C 404
call GET /analytics/teachers/me $SC; check "only teachers have profile stats (403)" $C 403

echo "Candidate page counts as a school view, even for a hidden profile"
signin "0803440$N" $TB TEACHER
call PUT /teachers/me $TB '{"fullName":"Kemi Bello '$N'","subjects":[{"subjectCode":"BIOLOGY","levels":["SSS"]}],"curricula":[],"availability":[],"location":{"stateCode":"LA","lga":"Ikeja"},"isPublic":false}'
call POST /applications $TB "{\"jobSlug\":\"$JSLUG\"}"; AID=$(echo "$B" | J 'd["id"]'); check "hidden teacher applies" $C 201
check "school opens the candidate" $(visit "/school/applications/$AID" "$CHROME" $SC) 200
sleep 2
call GET /analytics/teachers/me $TB; check "  teacher sees 1 school viewed them" "$(echo "$B" | J 'd["schoolsLast30Days"]')" 1

echo "Validation"
call POST /analytics/views $OS '{"target":"TEACHER","slug":"x","visitorKey":"not-a-hash"}'; check "bad visitor key rejected (422)" $C 422

echo "Pages"
page $TA "/teacher/dashboard" | grep -q "Profile views" && ok "teacher dashboard shows profile views" || bad "views card" missing
page $SC "/school/jobs" | grep -q "2 views" && ok "school jobs list shows '2 views'" || bad "job views on list" missing
summary
