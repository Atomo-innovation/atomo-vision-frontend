filepath = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device/services/device.py"
with open(filepath, 'r') as f:
    content = f.read()

# For Slave Serial
content = content.replace(
    "existing_serial.status = DEVICE_STATUS_ACTIVE\n            db.add(existing_serial)",
    "existing_serial.status = DEVICE_STATUS_ACTIVE\n            existing_serial.device_role = DEVICE_ROLE_SLAVE\n            db.add(existing_serial)",
    1 # First replacement is for slave serial
)

# For Slave MAC
content = content.replace(
    "existing_mac.status = DEVICE_STATUS_ACTIVE\n            db.add(existing_mac)",
    "existing_mac.status = DEVICE_STATUS_ACTIVE\n            existing_mac.device_role = DEVICE_ROLE_SLAVE\n            db.add(existing_mac)",
    1 # Second replacement is for slave MAC
)

# For Master Serial
content = content.replace(
    "existing_serial.status = DEVICE_STATUS_ACTIVE\n            db.add(existing_serial)",
    "existing_serial.status = DEVICE_STATUS_ACTIVE\n            existing_serial.device_role = DEVICE_ROLE_MASTER\n            db.add(existing_serial)",
    1 
)

# For Master MAC
content = content.replace(
    "existing_mac.status = DEVICE_STATUS_ACTIVE\n            db.add(existing_mac)",
    "existing_mac.status = DEVICE_STATUS_ACTIVE\n            existing_mac.device_role = DEVICE_ROLE_MASTER\n            db.add(existing_mac)",
    1
)

with open(filepath, 'w') as f:
    f.write(content)
print("Role update patched!")
