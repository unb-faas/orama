#!/bin/bash
ID=$1
USECASE=$2
LOGFILE=/logs/${ID}/${USECASE}/provision.log
PROVIDERS=$(ls /use-cases/${USECASE}/blueprints)
COUNTER=$(echo ${PROVIDERS} | wc -l)

extract_url() {
    local provider=$1
    local verb=$2
    if [ ! -f "${LOGFILE}" ]; then
        return
    fi
    grep "url = \"" "${LOGFILE}" \
        | grep "${provider}_${verb}_url" \
        | tail -n 1 \
        | sed -r "s/\x1B\[([0-9]{1,3}(;[0-9]{1,2})?)?[mGK]//g" \
        | awk -F' = ' '{print $2}' \
        | tr -d '"\r\n '
}

echo "{"
for PROVIDER in ${PROVIDERS}; do
    GET_URL=$(extract_url "${PROVIDER}" "get")
    POST_URL=$(extract_url "${PROVIDER}" "post")
    DELETE_URL=$(extract_url "${PROVIDER}" "delete")
    PUT_URL=$(extract_url "${PROVIDER}" "put")
    echo "\"${PROVIDER}\":{"
        echo "\"get\":\"${GET_URL}\","
        echo "\"post\":\"${POST_URL}\","
        echo "\"delete\":\"${DELETE_URL}\","
        echo "\"put\":\"${PUT_URL}\""
    echo "}"
    COUNTER=$((COUNTER - 1))
    if [ $COUNTER -gt 0 ]; then
        echo ","
    fi
done
echo "}"
