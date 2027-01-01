gamerule keep_inventory true
gamerule advance_time false
gamerule natural_health_regeneration false
gamerule pvp true
gamerule raids false
gamerule elytra_movement_check true
gamerule fire_spread_radius_around_player 0
gamerule random_tick_speed 300
gamerule max_snow_accumulation_height 8
execute store result score #mobs settings run gamerule spawn_mobs
execute if score #x settings matches 1 run gamerule block_drops true
$gamerule keep_inventory $(keep)
say gamerule keepInventory true
scoreboard players set keepInventory settings 1
tag @s add doFireTick
execute store result score #raids settings run gamerule raids
gamerule random_tick_speed 0
