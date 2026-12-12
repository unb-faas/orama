import datetime
import json
import os
import time
import azure.functions as func
from azure.core.exceptions import ResourceExistsError
from azure.storage.blob import BlobServiceClient
from alignment import Hirschberg

app = func.FunctionApp(http_auth_level=func.AuthLevel.ANONYMOUS)

ALGORITHM = "hirschberg"
OUTPUT_FILENAME = "hirschberg-"


@app.route(route="put", methods=["GET", "POST", "PUT"])
def put(req: func.HttpRequest) -> func.HttpResponse:
    try:
        dt = req.get_json()
    except ValueError:
        return func.HttpResponse(
            json.dumps({"error": "Invalid JSON body"}),
            status_code=400,
            mimetype="application/json",
        )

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
    container_name = dt.get("container") or dt.get("bucket") or "azure-covid19-spike"
    conn_str = dt.get("storageConnection") or os.environ.get("AZURE_STORAGE_CONNECTION_STRING")

    if not conn_str:
        return func.HttpResponse(
            json.dumps({"error": "Missing Azure Storage connection string"}),
            status_code=500,
            mimetype="application/json",
        )

    blob_service_client = BlobServiceClient.from_connection_string(conn_str)
    container_client = blob_service_client.get_container_client(container_name)
    try:
        container_client.create_container()
    except ResourceExistsError:
        pass

    result = {
        "id": exec_id,
        "service": _service,
        "started_at": str(started_at),
        "s1": {"content": _s1, "title": _t1, "length": len(s1)},
        "s2": {"content": _s2, "title": _t2, "length": len(s2)},
        "algorithm": ALGORITHM,
    }

    local_id = "%.20f" % time.time()
    _output_filename = OUTPUT_FILENAME + str(exec_id) + "_" + str(local_id)
    _output_path = f"{_service}/repetition_{_repetition}/concurrence_{_concurrence}/"
    blob_name = f"{_output_path}{_output_filename}.json"

    container_client.get_blob_client(blob_name).upload_blob(
        json.dumps(result), overwrite=True
    )

    h = Hirschberg()
    align_s1, align_s2 = h.align(s1, s2)
    score = h.score(align_s1, align_s2)

    finished_at = datetime.datetime.now()
    duration = str(finished_at - started_at)

    result = {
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

    container_client.get_blob_client(blob_name).upload_blob(
        json.dumps(result), overwrite=True
    )

    return func.HttpResponse(
        json.dumps({"result": "done"}),
        status_code=200,
        mimetype="application/json",
    )
