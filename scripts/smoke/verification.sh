#!/usr/bin/env bash
# Phase 3 / verification: teacher documents, review queue, decisions, badge; school CAC review; admin-only access.
# Needs the API built (uses `node apps/api/dist/cli/grant-admin.js` to make a reviewer).
. "$(dirname "$0")/lib.sh"
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
T=$S/t.jar; AD=$S/admin.jar; SC=$S/s.jar
printf '%%PDF-1.4\n%%id\n' > $S/doc.pdf; head -c 4000 /dev/urandom >> $S/doc.pdf
doc(){ # upload a VERIFICATION_DOCUMENT as $1 → $A
  call POST /media/uploads $1 "{\"kind\":\"VERIFICATION_DOCUMENT\",\"mime\":\"application/pdf\",\"sizeBytes\":$(stat -c%s $S/doc.pdf)}"
  A=$(echo "$B" | J 'd["assetId"]'); local url=$(echo "$B" | J 'd["uploadUrl"]'); case $url in http*) ;; *) url=$W$url;; esac
  curl -s -o /dev/null -X PUT "$url" -H 'content-type: application/pdf' --data-binary @$S/doc.pdf
  call POST /media/uploads/$A/complete $1; }
status_of_type(){ echo "$B" | J "[c['status'] for c in d['checks'] if c['type']=='$1'][0]"; }
check_id(){ psql_q "select id from \"VerificationCheck\" where \"teacherId\"='$TID' and type='$1'"; }
psql_q(){ docker exec r2t-dev-postgres-1 psql -U r2t -d r2t -tAc "$1"; }

echo "Teacher submits documents"
signin "0803510$N" $T TEACHER
call PUT /teachers/me $T '{"fullName":"Grace Okon '$N'","subjects":[{"subjectCode":"CHEMISTRY","levels":["SSS"]}],"curricula":[],"availability":[],"location":{"stateCode":"LA","lga":"Lagos Mainland"}}'
SLUG=$(echo "$B" | J 'd["slug"]'); S0=$(echo "$B" | J 'd["strength"]["percent"]'); check "teacher profile" $C 200
TID=$(psql_q "select \"userId\" from \"TeacherProfile\" where slug='$SLUG'")
doc $T; call POST /verification/me/checks $T "{\"type\":\"TRCN\",\"assetId\":\"$A\"}"; check "TRCN without its number is refused (422)" $C 422
for t in ID_DOCUMENT DEGREE; do doc $T; call POST /verification/me/checks $T "{\"type\":\"$t\",\"assetId\":\"$A\"}"; check "upload $t" $C 200; done
doc $T; call POST /verification/me/checks $T "{\"type\":\"TRCN\",\"assetId\":\"$A\",\"documentNumber\":\"TRCN/LA/$N\"}"; check "upload TRCN" $C 200
check "  all three in review" "$(echo "$B" | J '",".join(sorted(c["status"] for c in d["checks"]))')" "IN_REVIEW,IN_REVIEW,IN_REVIEW"
call GET /admin/verification/queue $T; check "a teacher can't open the review queue (403)" $C 403

echo "Reviewer"
signin "0803520$N" $AD SCHOOL_MEMBER
(cd "$ROOT/apps/api" && node dist/cli/grant-admin.js "0803520$N" >/dev/null) && ok "admin:grant command" || bad "admin:grant" failed
call POST /auth/refresh $AD; call GET /auth/me $AD; check "  admin role active after refresh" "$(echo "$B" | J '"ADMIN" in d["roles"]')" True
call GET /admin/verification/queue $AD; check "review queue" $C 200
check "  shows the 3 documents" "$(echo "$B" | J "len([c for c in d['teacherChecks'] if c['teacher']['fullName']=='Grace Okon $N'])")" 3
IDC=$(check_id ID_DOCUMENT); DEG=$(check_id DEGREE); TRC=$(check_id TRCN)
V0=$(psql_q "select count(*) from \"VerificationDocumentView\" where \"checkId\"='$IDC'")
call GET /admin/verification/checks/$IDC $AD; check "open a document" $C 200
DURL=$(echo "$B" | J 'd["documentUrl"]'); check "  the file itself downloads" $(curl -s -o /dev/null -w '%{http_code}' "$W$DURL") 200
check "  the opening is logged" "$(psql_q "select count(*) from \"VerificationDocumentView\" where \"checkId\"='$IDC'")" $((V0+1))

echo "Decisions → badge"
call POST /admin/verification/checks/$IDC/decision $AD '{"decision":"APPROVE"}'; check "approve ID" $C 200
call POST /admin/verification/checks/$DEG/decision $AD '{"decision":"APPROVE"}'; check "approve degree" $C 200
call POST /admin/verification/checks/$TRC/decision $AD '{"decision":"REJECT"}'; check "rejecting needs a reason (422)" $C 422
call POST /admin/verification/checks/$TRC/decision $AD '{"decision":"REJECT","reason":"The certificate number is not readable"}'; check "reject TRCN with reason" $C 200
call POST /admin/verification/checks/$TRC/decision $AD '{"decision":"APPROVE"}'; check "can't decide twice (409)" $C 409
sleep 3
call GET /verification/me $T; check "teacher sees the reason" "$(echo "$B" | J "[c['rejectionReason'] for c in d['checks'] if c['type']=='TRCN'][0]")" "The certificate number is not readable"
check "  still no badge (TRCN missing)" "$(echo "$B" | J 'd["badgeTier"]')" NEW
doc $T; call POST /verification/me/checks $T "{\"type\":\"TRCN\",\"assetId\":\"$A\",\"documentNumber\":\"TRCN/LA/$N\"}"; check "re-upload TRCN" "$(status_of_type TRCN)" IN_REVIEW
doc $T; call POST /verification/me/checks $T "{\"type\":\"ID_DOCUMENT\",\"assetId\":\"$A\"}"; check "can't replace a verified document (409)" $C 409
call POST /admin/verification/checks/$TRC/decision $AD '{"decision":"APPROVE"}'; check "approve TRCN" $C 200
for i in $(seq 1 10); do call GET /verification/me $T; [ "$(echo "$B" | J 'd["badgeTier"]')" = VERIFIED ] && break; sleep 1; done
check "teacher is now VERIFIED (via the event outbox)" "$(echo "$B" | J 'd["badgeTier"]')" VERIFIED
call GET /teachers/public/$SLUG $T; check "  badge on the public profile" "$(echo "$B" | J 'd["badgeTier"]')" VERIFIED
call GET /teachers/me $T; S1=$(echo "$B" | J 'd["profile"]["strength"]["percent"]'); [ "$S1" -gt "$S0" ] && ok "  profile strength rose $S0 → $S1" || bad "strength" "$S0 → $S1"

echo "School CAC review"
signin "0803530$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Trustworth Academy '$N'","location":{"stateCode":"LA","lga":"Ikeja"},"addressLine":"9 Opebi Road","curricula":["NIGERIAN"],"levels":["SSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/verification $SC '{"cacNumber":"RC765432"}'; check "school requests verification" $C 201
call POST /admin/verification/schools/$SID/decision $SC '{"decision":"APPROVE"}'; check "a school can't approve itself (403)" $C 403
call GET /admin/verification/schools/$SID $AD; check "reviewer opens the school" $C 200
call POST /admin/verification/schools/$SID/decision $AD '{"decision":"REJECT","reason":"CAC number belongs to a different company"}'; check "reject with reason" $C 200
call GET /schools/mine $SC; check "  school sees the reason" "$(echo "$B" | J 'd[0]["verificationNote"]')" "CAC number belongs to a different company"
call POST /schools/$SID/verification $SC '{"cacNumber":"RC765433"}'; check "  and can request again" $C 201
call POST /admin/verification/schools/$SID/decision $AD '{"decision":"APPROVE"}'; check "approve" $C 200
call GET /schools/mine $SC; check "  school is VERIFIED" "$(echo "$B" | J 'd[0]["verificationStatus"]')" VERIFIED

echo "Pages"
check "teacher verification page" $(status_of /teacher/verification $T) 200
check "admin queue page" $(status_of /admin/verification $AD) 200
check "admin document page" $(status_of /admin/verification/checks/$IDC $AD) 200
check "non-admin is sent away from /admin (redirect)" $(status_of /admin/verification $T) 307
summary
