execute store result storage datapack_patcher:last_command result int 1 store success storage datapack_patcher:last_command success byte 1 run scoreboard players set #a o 4
execute store result storage datapack_patcher:last_command result int 1 store success storage datapack_patcher:last_command success byte 1 if score #a o matches 4 run scoreboard players set #b o 9
execute store result storage datapack_patcher:last_command result int 1 store success storage datapack_patcher:last_command success byte 1 if score #a o matches 5 run scoreboard players set #b o 10
execute if data storage datapack_patcher:last_command {success:1b} run return run data get storage datapack_patcher:last_command result
return fail
