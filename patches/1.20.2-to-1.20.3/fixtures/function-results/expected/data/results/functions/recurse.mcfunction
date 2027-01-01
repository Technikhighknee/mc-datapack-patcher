execute store result storage datapack_patcher:last_command result int 1 store success storage datapack_patcher:last_command success byte 1 run scoreboard players remove #depth o 1
execute store result storage datapack_patcher:last_command result int 1 store success storage datapack_patcher:last_command success byte 1 if score #depth o matches 1.. run function results:recurse
execute if data storage datapack_patcher:last_command {success:1b} run return run data get storage datapack_patcher:last_command result
return fail
