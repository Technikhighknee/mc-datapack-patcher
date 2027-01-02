# Returns what `gamerule doFireTick` returned until 1.21.10.
execute store result storage datapack_patcher:game_rules value int 1 run gamerule fire_spread_radius_around_player
execute if data storage datapack_patcher:game_rules {value:0} run return 0
return 1
