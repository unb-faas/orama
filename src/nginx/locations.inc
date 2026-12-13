    client_max_body_size 300M;

    # Frontend (React dev server / static app + WebSocket HMR)
    location / {
        proxy_pass http://frontend:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Backend API & static exports (Basic Auth protected)
    location /backend/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://backend:3001/backend/;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /csvs/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://backend:3001/csvs/;
        proxy_set_header Host $http_host;
    }

    location /jsons/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://backend:3001/jsons/;
        proxy_set_header Host $http_host;
    }

    # Orchestrator API (strip /orchestrator prefix)
    location /orchestrator/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://orchestrator:3200/;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Benchmarker API & JMeter HTML reports
    location /benchmarker/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://benchmarker:3100/;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /reports/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://benchmarker:3100/reports/;
        proxy_set_header Host $http_host;
    }

    # Halsteader API (strip /halsteader prefix)
    location /halsteader/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://halsteader:3000/;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Predictor API (strip /predictor prefix)
    location /predictor/ {
        auth_basic "Orama API";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://predictor:5000/;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
