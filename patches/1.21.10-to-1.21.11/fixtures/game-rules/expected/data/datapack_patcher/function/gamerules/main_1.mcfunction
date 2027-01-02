# Returns what `gamerule disableRaids` returned until 1.21.10.
execute store result storage datapack_patcher:game_rules value int 1 run gamerule raids
execute if data storage datapack_patcher:game_rules {value:1} run return 0
return 1
