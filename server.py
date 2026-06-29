import json
import base64
import urllib.request
from io import BytesIO
from http.server import HTTPServer, BaseHTTPRequestHandler
from PIL import Image
import moondream as md

# Initialize the local Moondream 2 model using Apple Silicon Metal acceleration
print("==============================================================")
print("Loading local Moondream 2 VLM onto Mac Mini M4 GPU (Metal/MPS)...")
print("==============================================================")
try:
    model = md.vl(local=True, model="moondream2")
    print("✔ Moondream 2 model loaded successfully!")
except Exception as e:
    print(f"✘ Error loading Moondream model: {e}")
    print("Make sure your PyTorch installation has MPS/Metal access.")
    raise e

class MoondreamRequestHandler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        """Handle CORS pre-flight requests."""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-Moondream-Auth')
        self.end_headers()

    def do_POST(self):
        """Handle Moondream API proxy requests."""
        # Read content length and request data
        content_length = int(self.headers.get('Content-Length', 0))
        post_data = self.rfile.read(content_length)
        
        try:
            body = json.loads(post_data.decode('utf-8'))
        except Exception as e:
            self.send_response(400)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps({"error": f"Invalid JSON payload: {e}"}).encode('utf-8'))
            return

        # Parse the incoming image (supports Base64 data URIs or raw links)
        image_url = body.get("image_url")
        if not image_url:
            self.send_response(400)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps({"error": "Missing image_url field"}).encode('utf-8'))
            return

        try:
            if image_url.startswith("data:image"):
                # Decode Base64 image
                header, encoded = image_url.split(",", 1)
                image_data = base64.b64decode(encoded)
                image = Image.open(BytesIO(image_data))
            else:
                # Retrieve from external URL
                req = urllib.request.Request(image_url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req) as response:
                    image = Image.open(BytesIO(response.read()))
        except Exception as e:
            self.send_response(400)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps({"error": f"Failed to load/decode image: {e}"}).encode('utf-8'))
            return

        # Handle API Routing based on URL path
        path = self.path.rstrip('/')
        response_data = {}
        status_code = 200

        if path == "/v1/query":
            question = body.get("question", "")
            print(f"[VLM QUERY] Question: {question[:50]}...")
            try:
                res = model.query(image, question)
                response_data = {"answer": res.get("answer", "")}
            except Exception as e:
                status_code = 500
                response_data = {"error": f"Model inference error: {e}"}

        elif path == "/v1/detect":
            object_name = body.get("object", "")
            print(f"[VLM DETECT] Finding object: '{object_name}'")
            try:
                res = model.detect(image, object_name)
                response_data = {
                    "objects": [
                        {
                            "x_min": o["x_min"],
                            "y_min": o["y_min"],
                            "x_max": o["x_max"],
                            "y_max": o["y_max"]
                        } for o in res.get("objects", [])
                    ]
                }
            except Exception as e:
                status_code = 500
                response_data = {"error": f"Model inference error: {e}"}

        elif path == "/v1/segment":
            object_name = body.get("object", "")
            print(f"[VLM SEGMENT] Segmenting object: '{object_name}'")
            try:
                res = model.segment(image, object_name)
                response_data = {"path": res.get("path", "")}
            except ValueError as e:
                # Specific error if model doesn't support segmentation (e.g. moondream2)
                status_code = 501
                response_data = {
                    "error": f"Model segmentation template missing: {e}. "
                             "Segmentation requires a VLM model supporting segmentation outlines (e.g. Moondream 3)."
                }
            except Exception as e:
                status_code = 500
                response_data = {"error": f"Model inference error: {e}"}

        else:
            status_code = 404
            response_data = {"error": f"Endpoint '{path}' not found."}

        # Send response headers
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        
        # Write response data
        self.wfile.write(json.dumps(response_data).encode('utf-8'))

def run(server_class=HTTPServer, handler_class=MoondreamRequestHandler, port=2020):
    server_address = ('', port)
    httpd = server_class(server_address, handler_class)
    print(f"\n[LOCAL ENGINE SERVER] Server started offline at http://localhost:{port}/v1")
    print("Press CTRL+C to terminate.")
    print("==============================================================\n")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    print("\nStopping local server...")
    httpd.server_close()

if __name__ == '__main__':
    run()
