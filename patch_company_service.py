filepath = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/company/services/company.py"
with open(filepath, 'r') as f:
    content = f.read()

# Add import
import_target = "from app.core.services.events.service import dispatch_event"
import_replacement = """from app.core.services.events.service import dispatch_event
from app.device.repositories.company_device import CompanyDeviceRepository"""
if "CompanyDeviceRepository" not in content:
    content = content.replace(import_target, import_replacement)

# Create logic
create_target = """        company = await self.company_repo.create(db, obj_in.model_dump())
        dto = CompanyDTO.model_validate(company)"""
create_replacement = """        dumped_data = obj_in.model_dump()
        device_id = dumped_data.pop("device_id", None)
        company = await self.company_repo.create(db, dumped_data)
        dto = CompanyDTO.model_validate(company)
        
        if device_id:
            device_repo = CompanyDeviceRepository()
            assignment = await device_repo.get_current_by_device_id(db, device_id)
            if assignment:
                assignment.company_id = company.company_id
                db.add(assignment)
                await db.flush()"""
if "device_id = dumped_data.pop" not in content:
    content = content.replace(create_target, create_replacement)

# Update logic
update_target = """        updated = await self.company_repo.update(
            db, company, obj_in.model_dump(exclude_unset=True)
        )"""
update_replacement = """        dumped_data = obj_in.model_dump(exclude_unset=True)
        device_id = dumped_data.pop("device_id", None)
        updated = await self.company_repo.update(
            db, company, dumped_data
        )
        
        if device_id:
            device_repo = CompanyDeviceRepository()
            assignment = await device_repo.get_current_by_device_id(db, device_id)
            if assignment and not assignment.company_id:
                assignment.company_id = company.company_id
                db.add(assignment)
                await db.flush()"""
if "device_id = dumped_data.pop" not in content:
    content = content.replace(update_target, update_replacement)

with open(filepath, 'w') as f:
    f.write(content)
print("CompanyService patched!")
