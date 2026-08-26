filepath = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device_role/routes/v1/role.py"
with open(filepath, 'r') as f:
    content = f.read()

target = """        # Store in database via register-master API if role is master
        if new_role.role == "master":
            import httpx
            import uuid
            
            serial_no = f"SN-{uuid.uuid4().hex[:8].upper()}"
            
            payload = {
                "role": "master",
                "name": new_role.device_name,
                "ip": new_role.ip,
                "dns": new_role.dns,
                "mac_id": new_role.mac,
                "serial_no": serial_no
            }
            
            with httpx.Client() as client:
                try:
                    client.post("http://127.0.0.1:8000/v1/devices/register-master", json=payload, timeout=2.0)
                except Exception:
                    pass # Ignore if DB registration fails"""

replacement = """        # Store in database via register API based on role
        if new_role.role in ["master", "slave"]:
            import httpx
            import uuid
            
            serial_no = f"SN-{uuid.uuid4().hex[:8].upper()}"
            
            payload = {
                "role": new_role.role,
                "name": new_role.device_name,
                "ip": new_role.ip,
                "dns": new_role.dns,
                "mac_id": new_role.mac,
                "serial_no": serial_no
            }
            
            endpoint = "register-master" if new_role.role == "master" else "register-slave"
            with httpx.Client() as client:
                try:
                    client.post(f"http://127.0.0.1:8000/v1/devices/{endpoint}", json=payload, timeout=2.0)
                except Exception:
                    pass # Ignore if DB registration fails"""

if target in content:
    with open(filepath, 'w') as f:
        f.write(content.replace(target, replacement))
    print("role.py patched for slave!")
else:
    print("Could not find target block in role.py")
