filepath = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device/services/device.py"
with open(filepath, 'r') as f:
    lines = f.readlines()

new_lines = []
skip = False
count = 0
for i, line in enumerate(lines):
    if "async def set_device_inactive(" in line:
        count += 1
        if count == 2:
            skip = True
    
    if skip:
        if i >= 503: # just a rough bound
            skip = False
            continue
        continue
        
    new_lines.append(line)

with open(filepath, 'w') as f:
    f.writelines(new_lines)
