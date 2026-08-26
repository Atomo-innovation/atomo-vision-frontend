import httpx

payload = {
    "role": "slave",
    "name": "test-slave",
    "ip": "192.168.1.5",
    "dns": "test-slave.local",
    "mac_id": "AA:BB:CC:DD:EE:FF",
    "serial_no": "SN-TEST123"
}

try:
    with httpx.Client() as client:
        res = client.post("http://127.0.0.1:8000/v1/devices/register-slave", json=payload, timeout=2.0)
        print("Status code:", res.status_code)
        print("Response:", res.text)
except Exception as e:
    print("Exception:", e)
