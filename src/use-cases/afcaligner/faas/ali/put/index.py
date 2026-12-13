import base64
import datetime
import email.utils
import hashlib
import hmac
import json
import os
import time
import urllib.error
import urllib.request
from alignment import Hirschberg

ALGORITHM = "hirschberg"
OUTPUT_FILENAME = "hirschberg-"


def _parse_event_body(raw_event):
    if isinstance(raw_event, (bytes, bytearray)):
        event = json.loads(raw_event.decode("utf-8"))
    elif isinstance(raw_event, str):
        event = json.loads(raw_event)
    else:
        event = raw_event or {}

    if isinstance(event, dict) and "body" in event:
        body = event["body"]
        if event.get("isBase64Encoded") and isinstance(body, str):
            body = base64.b64decode(body).decode("utf-8")
        if isinstance(body, str):
            return json.loads(body)
        if isinstance(body, dict):
            return body
    return event


def _oss_put_object(bucket, region, access_key, secret_key, object_key, payload_bytes):
    content_type = "application/json"
    date_str = email.utils.formatdate(usegmt=True)
    canonical_resource = f"/{bucket}/{object_key}"
    string_to_sign = f"PUT\n\n{content_type}\n{date_str}\n{canonical_resource}"
    signature = base64.b64encode(
        hmac.new(
            secret_key.encode("utf-8"),
            string_to_sign.encode("utf-8"),
            hashlib.sha1,
        ).digest()
    ).decode("utf-8")

    headers = {
        "Date": date_str,
        "Content-Type": content_type,
        "Authorization": f"OSS {access_key}:{signature}",
    }

    endpoints = [
        f"https://{bucket}.oss-{region}-internal.aliyuncs.com/{object_key}",
        f"https://{bucket}.oss-{region}.aliyuncs.com/{object_key}",
    ]
    last_err = None
    for url in endpoints:
        req = urllib.request.Request(url, data=payload_bytes, headers=headers, method="PUT")
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.status
        except urllib.error.URLError as err:
            last_err = err
    raise RuntimeError(f"Failed to upload object to OSS: {last_err}")


def put(raw_event, context):
    try:
        dt = _parse_event_body(raw_event)
    except Exception as exc:
        return {
            "statusCode": 400,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({"error": f"Invalid JSON body: {exc}"}),
        }

    _s1 = dt["s1"]
    _s2 = dt["s2"]
    _t1 = dt["t1"]
    _t2 = dt["t2"]
    _service = dt["service"]
    _concurrence = dt["concurrence"]
    _repetition = dt["repetition"]
    exec_id = dt["execid"]
    s1 = list(_s1)
    s2 = list(_s2)
    started_at = datetime.datetime.now()

    bucket_name = os.environ.get("MAIN_BUCKET") or dt.get("bucket")
    region = os.environ.get("REGION", "us-east-1")
    access_key = os.environ.get("ALICLOUD_ACCESS_KEY", "")
    secret_key = os.environ.get("ALICLOUD_SECRET_KEY", "")

    if not bucket_name or not access_key or not secret_key:
        return {
            "statusCode": 500,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({"error": "Missing OSS bucket or credentials"}),
        }

    local_id = "%.20f" % time.time()
    _output_filename = OUTPUT_FILENAME + str(exec_id) + "_" + str(local_id)
    _output_path = f"{_service}/repetition_{_repetition}/concurrence_{_concurrence}/"
    object_key = f"{_output_path}{_output_filename}.json"

    initial_result = {
        "id": exec_id,
        "service": _service,
        "started_at": str(started_at),
        "s1": {"content": _s1, "title": _t1, "length": len(s1)},
        "s2": {"content": _s2, "title": _t2, "length": len(s2)},
        "algorithm": ALGORITHM,
    }
    _oss_put_object(
        bucket_name,
        region,
        access_key,
        secret_key,
        object_key,
        json.dumps(initial_result).encode("utf-8"),
    )

    h = Hirschberg()
    align_s1, align_s2 = h.align(s1, s2)
    score = h.score(align_s1, align_s2)

    finished_at = datetime.datetime.now()
    duration = str(finished_at - started_at)

    final_result = {
        "id": exec_id,
        "service": _service,
        "started_at": str(started_at),
        "finished_at": str(finished_at),
        "s1": {"content": _s1, "title": _t1, "length": len(s1), "align": align_s1},
        "s2": {"content": _s2, "title": _t2, "length": len(s2), "align": align_s2},
        "duration": duration,
        "score": score,
        "algorithm": ALGORITHM,
    }
    _oss_put_object(
        bucket_name,
        region,
        access_key,
        secret_key,
        object_key,
        json.dumps(final_result).encode("utf-8"),
    )

    return {
        "statusCode": 200,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps({"result": "done"}),
    }
