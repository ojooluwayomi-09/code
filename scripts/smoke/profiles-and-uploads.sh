#!/usr/bin/env bash
# Phase 1: teacher profile, photo/video/portfolio uploads, privacy, school verification with certificate.
. "$(dirname "$0")/lib.sh"
T=$S/t.jar; T2=$S/t2.jar; SC=$S/s.jar
# upload KIND MIME FILE JAR [declaredSize] → asset id in $A, PUT status in $PUTC
upload(){ local kind=$1 mime=$2 f=$3 jar=$4 size=${5:-$(stat -c%s $3)}
  call POST /media/uploads $jar "{\"kind\":\"$kind\",\"mime\":\"$mime\",\"sizeBytes\":$size}"
  [ "$C" != 200 ] && { A=""; return; }
  A=$(echo "$B" | J 'd["assetId"]'); local url=$(echo "$B" | J 'd["uploadUrl"]')
  case $url in http*) ;; *) url=$W$url;; esac
  PUTC=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$url" -H "content-type: $mime" --data-binary @$f)
  call POST /media/uploads/$A/complete $jar; }
head -c 20000 /dev/urandom > $S/photo.jpg
head -c 3000000 /dev/urandom > $S/video.mp4
head -c 25000000 /dev/urandom > $S/bigvideo.mp4
printf '%%PDF-1.4\n%%test\n' > $S/doc.pdf; head -c 5000 /dev/urandom >> $S/doc.pdf
head -c 6000000 /dev/urandom > $S/huge.jpg

echo "Teacher"
signin "0803120$N" $T TEACHER
call PUT /teachers/me/photo $T '{"assetId":null}'; check "file routes need a profile first (404)" $C 404
call PUT /teachers/me $T '{"fullName":"Amara Okafor","bio":"Six years teaching JSS and SSS Mathematics in Ikeja with strong WAEC results.","subjects":[{"subjectCode":"MATHEMATICS","levels":["JSS","SSS"]}],"curricula":["NIGERIAN"],"availability":[{"weekday":1,"startMin":480,"endMin":960}],"location":{"stateCode":"LA","lga":"Ikeja"},"salary":{"minKobo":15000000,"maxKobo":25000000},"maxCommuteKm":8}'
check "save profile" $C 200; SLUG=$(echo "$B" | J 'd["slug"]'); S0=$(echo "$B" | J 'd["strength"]["percent"]')

echo "Photo"
call POST /media/uploads $T '{"kind":"PROFILE_PHOTO","mime":"application/pdf","sizeBytes":100}'; check "wrong type rejected (422)" $C 422
call POST /media/uploads $T '{"kind":"PROFILE_PHOTO","mime":"image/jpeg","sizeBytes":9000000}'; check "declared oversize rejected (422)" $C 422
upload PROFILE_PHOTO image/jpeg $S/photo.jpg $T; check "photo sent to storage" $PUTC 200; check "photo upload complete" $C 200
PHOTO=$A; PURL=$(echo "$B" | J 'd["url"]')
call PUT /teachers/me/photo $T "{\"assetId\":\"$PHOTO\"}"; check "attach photo" $C 200
S1=$(echo "$B" | J 'd["strength"]["percent"]'); [ "$S1" -gt "$S0" ] && ok "profile strength rose $S0 → $S1" || bad "strength rose" "$S0 → $S1"
curl -s "$W$PURL" | cmp -s - $S/photo.jpg && ok "photo served byte-identical" || bad "photo served" "differs"
upload PROFILE_PHOTO image/jpeg $S/huge.jpg $T 1000; check "file bigger than declared is caught (422)" $C 422

echo "Video"
PF=$(curl -s -o /dev/null -D - -X OPTIONS "${R2T_API_DIRECT:-http://localhost:4000}/api/v1/media/local/upload/x" -H "Origin: $W" -H 'Access-Control-Request-Method: PUT' -H 'Access-Control-Request-Headers: content-type' | grep -i '^access-control-allow-origin' | tr -d '\r' | awk '{print $2}')
check "browser may upload straight to storage (CORS)" "$PF" "$W"
upload INTRO_VIDEO video/mp4 $S/video.mp4 $T; check "3 MB video" $C 200; VID=$A
upload INTRO_VIDEO video/mp4 $S/bigvideo.mp4 $T; check "25 MB video sent" $PUTC 200; check "25 MB video complete" $C 200; VID2=$A
call PUT /teachers/me/video $T "{\"assetId\":\"$VID\"}"; check "attach video" $C 200
call PUT /teachers/me/video $T "{\"assetId\":\"$VID2\"}"; check "replace video" $C 200
call PUT /teachers/me/photo $T "{\"assetId\":\"$VID2\"}"; check "a video can't be used as the photo (422)" $C 422

echo "Portfolio"
upload PORTFOLIO_FILE application/pdf $S/doc.pdf $T; check "portfolio upload" $C 200; DOC=$A
call POST /teachers/me/portfolio $T "{\"type\":\"LESSON_PLAN\",\"title\":\"SS2 Algebra\",\"assetId\":\"$DOC\"}"; check "add portfolio item" $C 201
ITEM=$(echo "$B" | J 'd["portfolio"][0]["id"]'); DURL=$(echo "$B" | J 'd["portfolio"][0]["url"]')
check "private file downloads" $(curl -s -o /dev/null -w '%{http_code}' "$W$DURL") 200
check "tampered private link refused (403)" $(curl -s -o /dev/null -w '%{http_code}' "$W${DURL%?}x") 403
call GET /teachers/public/$SLUG $T
echo "$B" | grep -q portfolio && bad "public page hides portfolio" found || ok "public page hides portfolio"
echo "$B" | grep -qi salary && bad "public page hides salary" found || ok "public page hides salary"

echo "Another teacher"
signin "0803130$N" $T2 TEACHER
call PUT /teachers/me $T2 '{"fullName":"Bola Ade","subjects":[],"curricula":[],"availability":[]}'
call PUT /teachers/me/photo $T2 "{\"assetId\":\"$PHOTO\"}"; check "can't use someone else's upload (422)" $C 422
call DELETE /teachers/me/portfolio/$ITEM $T2; check "can't delete someone else's file (404)" $C 404

echo "Removing files"
call DELETE /teachers/me/portfolio/$ITEM $T; check "remove portfolio item" $C 200
check "  file is gone (404)" $(curl -s -o /dev/null -w '%{http_code}' "$W$DURL") 404
call PUT /teachers/me/photo $T '{"assetId":null}'; check "remove photo" $C 200
check "  old photo is gone (404)" $(curl -s -o /dev/null -w '%{http_code}' "$W$PURL") 404

echo "School verification"
signin "0803140$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Bright Future College '$N'","location":{"stateCode":"LA","lga":"Surulere"},"addressLine":"12 Adeniran Ogunsanya St","curricula":["NIGERIAN"],"levels":["JSS"]}'
check "create school" $C 201; SID=$(echo "$B" | J 'd["id"]')
upload SCHOOL_DOCUMENT application/pdf $S/doc.pdf $SC; check "CAC certificate upload" $C 200
call POST /schools/$SID/verification $SC "{\"cacNumber\":\"RC123456\",\"cacDocumentAssetId\":\"$A\"}"
check "request verification with certificate" $C 201; check "  hasCacDocument" "$(echo "$B" | J 'd["hasCacDocument"]')" True

echo "Pages"
call PUT /teachers/me/photo $T "{\"assetId\":\"$(upload PROFILE_PHOTO image/jpeg $S/photo.jpg $T >/dev/null; echo $A)\"}"
page "" "/t/$SLUG" | grep -q '<video' && ok "public page shows the uploaded video" || bad "public video" missing
check "teacher profile page" $(status_of /teacher/profile $T) 200
check "school dashboard" $(status_of /school/dashboard $SC) 200
check "health" "$(curl -s $API/health | J 'd["status"]')" ok
summary
