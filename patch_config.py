import re

with open("src/features/setup/config.ts", "r") as f:
    content = f.read()

old_code = """    case 'user':
      return Boolean(state.user?.userId?.trim());
    default:
      return false;"""

new_code = """    case 'user':
      if (state.deviceRole?.roleSelected && (state.device?.deviceRole === 'slave' || state.device?.deviceRole === 'client')) {
        return true;
      }
      return Boolean(state.user?.userId?.trim());
    default:
      return false;"""

content = content.replace(old_code, new_code)

with open("src/features/setup/config.ts", "w") as f:
    f.write(content)
print("done config.ts")
