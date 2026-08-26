import re

filepath = "/home/ohm-vyas/Downloads/api/fast-api_backend/app/device/services/device.py"
with open(filepath, 'r') as f:
    content = f.read()

# Replace register_slave existing_serial block
slave_serial_old = """        existing_serial = await self.device_repo.get_by_serial_no(db, obj_in.serial_no)
        if existing_serial:
            logger.warning(
                "device.register_slave.rejected",
                reason="duplicate_serial_no",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            raise DeviceAlreadyExistsException("serial_no", obj_in.serial_no)"""

slave_serial_new = """        existing_serial = await self.device_repo.get_by_serial_no(db, obj_in.serial_no)
        if existing_serial:
            logger.info(
                "device.register_slave.updated_existing",
                reason="existing_serial_no",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            existing_serial.updated_at = datetime.now(timezone.utc)
            existing_serial.status = DEVICE_STATUS_ACTIVE
            db.add(existing_serial)
            await db.flush()
            assignment = await self.company_device_repo.get_current_by_device_id(db, existing_serial.device_id)
            return SlaveRegisterResponse(
                device_id=existing_serial.device_id,
                approval_status=assignment.approval_status if assignment else APPROVAL_STATUS_PENDING,
            )"""
content = content.replace(slave_serial_old, slave_serial_new)

# Replace register_slave existing_mac block
slave_mac_old = """        existing_mac = await self.device_repo.get_by_mac_id(db, obj_in.mac_id)
        if existing_mac:
            logger.warning(
                "device.register_slave.rejected",
                reason="duplicate_mac_id",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            raise DeviceAlreadyExistsException("mac_id", obj_in.mac_id)"""

slave_mac_new = """        existing_mac = await self.device_repo.get_by_mac_id(db, obj_in.mac_id)
        if existing_mac:
            logger.info(
                "device.register_slave.updated_existing",
                reason="existing_mac_id",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            existing_mac.updated_at = datetime.now(timezone.utc)
            existing_mac.status = DEVICE_STATUS_ACTIVE
            db.add(existing_mac)
            await db.flush()
            assignment = await self.company_device_repo.get_current_by_device_id(db, existing_mac.device_id)
            return SlaveRegisterResponse(
                device_id=existing_mac.device_id,
                approval_status=assignment.approval_status if assignment else APPROVAL_STATUS_PENDING,
            )"""
content = content.replace(slave_mac_old, slave_mac_new)

# Replace register_master existing_serial block
master_serial_old = """        existing_serial = await self.device_repo.get_by_serial_no(db, obj_in.serial_no)
        if existing_serial:
            logger.warning(
                "device.register_master.rejected",
                reason="duplicate_serial_no",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            raise DeviceAlreadyExistsException("serial_no", obj_in.serial_no)"""

master_serial_new = """        existing_serial = await self.device_repo.get_by_serial_no(db, obj_in.serial_no)
        if existing_serial:
            logger.info(
                "device.register_master.updated_existing",
                reason="existing_serial_no",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            existing_serial.updated_at = datetime.now(timezone.utc)
            existing_serial.status = DEVICE_STATUS_ACTIVE
            db.add(existing_serial)
            await db.flush()
            assignment = await self.company_device_repo.get_current_by_device_id(db, existing_serial.device_id)
            return MasterRegisterResponse(
                device_id=existing_serial.device_id,
                approval_status=assignment.approval_status if assignment else APPROVAL_STATUS_PENDING,
            )"""
content = content.replace(master_serial_old, master_serial_new)

# Replace register_master existing_mac block
master_mac_old = """        existing_mac = await self.device_repo.get_by_mac_id(db, obj_in.mac_id)
        if existing_mac:
            logger.warning(
                "device.register_master.rejected",
                reason="duplicate_mac_id",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            raise DeviceAlreadyExistsException("mac_id", obj_in.mac_id)"""

master_mac_new = """        existing_mac = await self.device_repo.get_by_mac_id(db, obj_in.mac_id)
        if existing_mac:
            logger.info(
                "device.register_master.updated_existing",
                reason="existing_mac_id",
                serial_no=obj_in.serial_no,
                client_ip=client_ip,
            )
            existing_mac.updated_at = datetime.now(timezone.utc)
            existing_mac.status = DEVICE_STATUS_ACTIVE
            db.add(existing_mac)
            await db.flush()
            assignment = await self.company_device_repo.get_current_by_device_id(db, existing_mac.device_id)
            return MasterRegisterResponse(
                device_id=existing_mac.device_id,
                approval_status=assignment.approval_status if assignment else APPROVAL_STATUS_PENDING,
            )"""
content = content.replace(master_mac_old, master_mac_new)

with open(filepath, 'w') as f:
    f.write(content)
print("done")
