from flask import Flask, request, jsonify
import numpy as np
import tensorflow as tf
import joblib
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.decomposition import PCA
import pandas as pd
from flask_cors import CORS

best_results_path = "/model/best_results/Halstead_20251117_232305-opt_False-opt_ep_5-train_ep_100/"
model_name = "model_BLSTM.keras"

# Run the app Flask
app = Flask(__name__)
CORS(app)

# Load the model
model = tf.keras.models.load_model(f"{best_results_path}{model_name}")

# Load encoders
encoders = joblib.load(f"{best_results_path}/encoders.pkl")

# Load scaler
scaler = joblib.load(f"{best_results_path}/scaler.pkl")
print("Scaler order: ", scaler.feature_names_in_)

# Load feature order
feature_order = joblib.load(f"{best_results_path}/feature_order.pkl")
print("Feature Order:", feature_order)

# Local PCA
#pca = joblib.load(f"{best_results_path}/pca.pkl")

# Local PCA scaler
#pca_scaler = joblib.load(f"{best_results_path}/pca_scaler.pkl")

def categorize(data):
    for column in ['provider', 'input_level']:
        data[column] = encoders[column].transform(data[column])
    return data

def decategorize(data):
    for column, label_encoder in encoders.items():
        data[column] = label_encoder.inverse_transform(data[column].astype(int))    
    return data

def normalize(data):
    normalized_data = data.copy()
    normalized_data = normalized_data[scaler.feature_names_in_]
    columns_to_normalize = [col for col in normalized_data.columns]
    app.logger.info(columns_to_normalize)
    normalized_data[columns_to_normalize] = scaler.transform(normalized_data[columns_to_normalize])
    return normalized_data

def denormalize(normalized_data):
    normalized_data = normalized_data.copy()
    normalized_data = normalized_data[scaler.feature_names_in_]
    columns_to_normalize = [col for col in normalized_data.columns]
    denormalized_data = normalized_data.copy()
    denormalized_data[columns_to_normalize] = scaler.inverse_transform(normalized_data[columns_to_normalize])
    return denormalized_data

cols_pca = [
        "total_operands", 
        "distinct_operands", 
        "total_operators", 
        "distinct_operators",
        "time", 
        "bugs", 
        "effort", 
        "volume", 
        #"difficulty", 
        #"vocabulary", 
        #"length"
    ]

# def reduce_scale_pca(data):
#     # Normalize
#     X_scaled = pca_scaler.transform(data[cols_pca])

#     # Reduce to 1 component
#     principal_components = pca.transform(X_scaled)

#     # Add to dataset
#     df_pca = pd.DataFrame(principal_components, columns=["PCA1"])
#     #df_pca = pd.DataFrame(principal_components, columns=["PCA1"])
#     data["duration"] = 0
#     df = data.merge(df_pca, left_index=True, right_index=True)

#     return df

def remove_reduced_collumns(data):
    return data.drop(columns=cols_pca, axis=1)

# Route to prediction
@app.route('/predict_duration', methods=['POST'])
def predict_latency():
    try:
        data = request.json
        expected_fields = [
         'concurrency', 
         'provider',
         'input_level', 
         'total_operands', 
         'distinct_operands', 
         'total_operators', 
         'distinct_operators', 
         'time', 
         'bugs', 
         'effort', 
         'volume', 
         'difficulty', 
         'vocabulary', 
         'length', 
         'success']

        if not all(field in data for field in expected_fields):
            return jsonify({"error": "Missing fields in input data"}), 400
        df = pd.DataFrame([data])       
        data = categorize(df)
        data['duration'] = 0
        
        # Reduce scale - REMOVED
        #data = reduce_scale_pca(data)
        #data = remove_reduced_collumns(data)
        #columns_to_normalize = [col for col in data.columns]
        data = normalize(data)
        #data = pd.DataFrame(data)
        data = data.drop(columns=['duration'])
        app.logger.info("CP03")
                
        trained_field = [
         'concurrency', 
         'success',
         'provider',
         'input_level',
         'total_operands', 
         'distinct_operands', 
         'total_operators', 
         'distinct_operators', 
         'time', 
         'bugs', 
         'effort', 
         'volume', 
         'difficulty', 
         'vocabulary', 
         'length']
        
        # Predict
        prediction = model.predict(data)
        data["duration"] = prediction[0][0]
        result = denormalize(data)
        result = decategorize(result)
        result["predicted_duration"] = result["duration"]
        result = result.drop(columns=[  "success",
                                        "total_operands", 
                                        "distinct_operands",
                                        "total_operators", 
                                        "distinct_operators", 
                                        "time", 
                                        "bugs", 
                                        "effort",
                                        "volume", 
                                        "difficulty", 
                                        "vocabulary", 
                                        "length",
                                        "duration",
                                        "input_level",
                                        "PCA1"], errors="ignore")
        result["predicted_duration"] = result["predicted_duration"].abs()
        simple_result = {}
        for i in result:
            simple_result[i] = result[i][0]
        return simple_result
    except Exception as e:
        app.logger.error(e)
        return jsonify({"error": str(e)}), 500


PREDICTOR_OPENAPI = {
    "openapi": "3.0.3",
    "info": {
        "title": "Orama Predictor API",
        "version": "1.0.0",
        "description": "ML runtime prediction API for serverless functions using a pre-trained BLSTM model and Halstead complexity features."
    },
    "servers": [{"url": "/predictor", "description": "Nginx Gateway"}],
    "components": {
        "securitySchemes": {
            "basicAuth": {"type": "http", "scheme": "basic"}
        }
    },
    "security": [{"basicAuth": []}],
    "paths": {
        "/predict_duration": {
            "post": {
                "tags": ["Prediction"],
                "summary": "Predict function execution duration (ms)",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "required": [
                                    "concurrency", "provider", "input_level",
                                    "total_operands", "distinct_operands",
                                    "total_operators", "distinct_operators",
                                    "time", "bugs", "effort", "volume",
                                    "difficulty", "vocabulary", "length", "success"
                                ],
                                "properties": {
                                    "concurrency": {"type": "integer", "example": 10},
                                    "provider": {"type": "string", "enum": ["lambda", "gcf", "azf", "afc"], "example": "lambda"},
                                    "input_level": {"type": "string", "enum": ["low", "medium", "high"], "example": "medium"},
                                    "total_operands": {"type": "number", "example": 45},
                                    "distinct_operands": {"type": "number", "example": 18},
                                    "total_operators": {"type": "number", "example": 52},
                                    "distinct_operators": {"type": "number", "example": 14},
                                    "time": {"type": "number", "example": 112.5},
                                    "bugs": {"type": "number", "example": 0.16},
                                    "effort": {"type": "number", "example": 2025.0},
                                    "volume": {"type": "number", "example": 485.0},
                                    "difficulty": {"type": "number", "example": 20.2},
                                    "vocabulary": {"type": "number", "example": 32},
                                    "length": {"type": "number", "example": 250},
                                    "success": {"type": "number", "example": 1}
                                }
                            }
                        }
                    }
                },
                "responses": {
                    "200": {"description": "Predicted duration and concurrency"},
                    "400": {"description": "Missing fields in input data"},
                    "500": {"description": "Prediction error"}
                }
            }
        }
    }
}


@app.route('/openapi.json', methods=['GET'])
def openapi_spec():
    return jsonify(PREDICTOR_OPENAPI), 200


@app.route('/api-doc', methods=['GET'])
@app.route('/api-doc/', methods=['GET'])
def swagger_ui():
    html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Orama Predictor API — Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    const specUrl = window.location.pathname.replace(/\\/api-doc\\/?$/, '/openapi.json');
    SwaggerUIBundle({ url: specUrl, dom_id: '#swagger-ui' });
  </script>
</body>
</html>"""
    return html, 200, {"Content-Type": "text/html; charset=utf-8"}


# Start the server
if __name__ == '__main__':
    app.run(host='0.0.0.0', debug=True)
