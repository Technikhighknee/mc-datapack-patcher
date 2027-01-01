data merge storage datapack_patcher:last_command {result:0,success:1b}
# nothing certain
execute store result storage datapack_patcher:last_command result int 1 store success storage datapack_patcher:last_command success byte 1 if score #zz o matches 5 run scoreboard players set #b o 10
execute if data storage datapack_patcher:last_command {success:1b} run return run data get storage datapack_patcher:last_command result
return fail
