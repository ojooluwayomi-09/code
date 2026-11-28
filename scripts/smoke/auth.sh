#!/usr/bin/env bash
# Decision 17: sign-in with email + password (or Google); email confirmed by link; phone verified by SMS code;
# both required before applying for or publishing a job.
. "$(dirname "$0")/lib.sh"
U=$S/u.jar; U2=$S/u2.jar; SC=$S/s.jar
EMAIL="new$N@test.example"; PHONE="0803710$N"
mail_token(){ # to subject → token from the newest matching email
  local id; id=$(curl -s "$MAILPIT/api/v1/search?query=to%3A$1%20subject%3A$2" | J 'd["messages"][0]["ID"]')
  curl -s "$MAILPIT/api/v1/message/$id" | J 'd["Text"]' | grep -oE 'token=[A-Za-z0-9_-]+' | head -1 | cut -d= -f2; }

echo "Sign-in options"
call GET /auth/providers $U; check "providers (Google off until configured)" "$(echo "$B" | J 'd["google"]')" False
check "Google start answers 404 when not configured" $(curl -s -o /dev/null -w '%{http_code}' "$API/auth/google") 404
call POST /auth/otp/request $U '{"phone":"08031234567"}'; check "old phone-code sign-in is gone (404)" $C 404

echo "Sign up"
call POST /auth/signup $U "{\"email\":\"$EMAIL\",\"password\":\"short\",\"acceptTerms\":true}"; check "short password rejected (422)" $C 422
call POST /auth/signup $U "{\"email\":\"$EMAIL\",\"password\":\"Teach-in-Lagos-1\"}"; check "terms must be accepted (422)" $C 422
call POST /auth/signup $U "{\"email\":\"$EMAIL\",\"password\":\"Teach-in-Lagos-1\",\"acceptTerms\":true}"; check "sign up" $C 200
check "  signed in, email not yet confirmed, no phone" "$(echo "$B" | J 'str(d["user"]["emailVerified"])+"/"+str(d["user"]["phoneVerified"])')" "False/False"
call POST /auth/signup $U2 "{\"email\":\"$EMAIL\",\"password\":\"another-pass\",\"acceptTerms\":true}"; check "same email again → 409" $C 409
call POST /auth/roles $U '{"roles":["TEACHER"]}'

echo "Sign in"
call POST /auth/login $U2 "{\"email\":\"$EMAIL\",\"password\":\"wrong-password\"}"; check "wrong password → 401" $C 401
call POST /auth/login $U2 "{\"email\":\"nobody$N@test.example\",\"password\":\"whatever1\"}"; check "unknown email → same 401" $C 401
call POST /auth/login $U2 "{\"email\":\"NEW$N@TEST.EXAMPLE\",\"password\":\"Teach-in-Lagos-1\"}"; check "right password (email case doesn't matter)" $C 200

echo "Gate: unverified accounts can't apply or publish"
call PUT /teachers/me $U '{"fullName":"Tolu Ade '$N'","subjects":[{"subjectCode":"ENGLISH","levels":["JSS"]}],"curricula":[],"availability":[],"location":{"stateCode":"LA","lga":"Ikeja"}}'
LIVE=$(curl -s "$API/jobs/public?limit=1" | J 'd["items"][0]["slug"]')
call POST /applications $U "{\"jobSlug\":\"$LIVE\"}"; check "apply before verifying → 403" $C 403
check "  says what's missing" "$(echo "$B" | J '",".join(e["path"] for e in d["errors"])')" "email,phone"
signin "0803720$N" $SC SCHOOL_MEMBER
call POST /schools $SC '{"name":"Gatehouse School '$N'","location":{"stateCode":"LA","lga":"Ikeja"},"addressLine":"7 Toyin Street","curricula":["NIGERIAN"],"levels":["JSS"]}'; SID=$(echo "$B" | J 'd["id"]')
call POST /schools/$SID/jobs $SC '{"title":"JSS English Teacher '$N'","subjectCode":"ENGLISH","levels":["JSS"],"curricula":["NIGERIAN"],"employmentType":"FULL_TIME","salary":{"minKobo":12000000,"maxKobo":16000000},"description":"Teach JSS English language and literature in a friendly school.","location":{"stateCode":"LA","lga":"Ikeja"}}'
JID=$(echo "$B" | J 'd["id"]'); JSLUG=$(echo "$B" | J 'd["slug"]')
call POST /jobs/$JID/status $SC '{"status":"OPEN"}'; check "a verified school member can publish" $C 201

echo "Confirm email"
call POST /auth/email/verify $U '{"token":"not-a-real-token-but-long-enough"}'; check "bad link → 400" $C 400
TOKEN=$(mail_token $EMAIL Confirm); call POST /auth/email/verify $U "{\"token\":\"$TOKEN\"}"; check "confirmation link from the email" $C 200
call POST /auth/email/verify $U "{\"token\":\"$TOKEN\"}"; check "  works only once" $C 400

echo "Verify phone"
call POST /auth/phone/start $U "{\"phone\":\"$PHONE\"}"; check "send code" $C 200
call POST /auth/phone/confirm $U "{\"phone\":\"$PHONE\",\"code\":\"000000\"}"; check "wrong code → 400" $C 400
CODE=$(curl -s "$API/dev/sms/latest?phone=$PHONE" | J 'd["code"]')
call POST /auth/phone/confirm $U "{\"phone\":\"$PHONE\",\"code\":\"$CODE\"}"; check "right code" "$(echo "$B" | J 'd["phoneVerified"]')" True
echo "  (waiting 61s: sign-ups are limited to 5 per minute)"; sleep 61
rm -f $U2; call POST /auth/signup $U2 "{\"email\":\"other$N@test.example\",\"password\":\"another-pass\",\"acceptTerms\":true}"; check "second account signs up" $C 200
call POST /auth/phone/start $U2 "{\"phone\":\"$PHONE\"}"; check "number already verified on another account → 409" $C 409
call POST /applications $U "{\"jobSlug\":\"$JSLUG\"}"; check "verified teacher can apply" $C 201

echo "Forgot password"
call POST /auth/password/forgot $U2 "{\"email\":\"nobody$N@test.example\"}"; check "unknown email: same 'ok' (no leak)" $C 200
call POST /auth/password/forgot $U2 "{\"email\":\"$EMAIL\"}"; check "reset email requested" $C 200
RT=$(mail_token $EMAIL Reset)
call POST /auth/password/reset $U2 "{\"token\":\"$RT\",\"password\":\"Brand-new-pass-9\"}"; check "reset with the emailed link" $C 200
call POST /auth/refresh $U; check "  old sessions signed out" $C 401
call POST /auth/login $U "{\"email\":\"$EMAIL\",\"password\":\"Teach-in-Lagos-1\"}"; check "  old password no longer works" $C 401
call POST /auth/login $U "{\"email\":\"$EMAIL\",\"password\":\"Brand-new-pass-9\"}"; check "  new password works" $C 200

echo "Pages"
check "sign-in page" $(status_of /sign-in) 200
page "" "/sign-in" | grep -q "Forgot password?" && ok "  has email + password form" || bad "sign-in form" missing
check "forgot-password page" $(status_of /forgot-password) 200
check "reset-password page" $(status_of "/reset-password?token=x") 200
check "verify-email page" $(status_of "/verify-email?token=x") 200
check "account verification page" $(status_of /account/verify $U) 200
summary
