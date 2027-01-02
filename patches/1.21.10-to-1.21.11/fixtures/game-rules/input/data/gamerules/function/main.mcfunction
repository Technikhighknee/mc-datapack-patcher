gamerule keepInventory true
gamerule doDaylightCycle false
gamerule naturalRegeneration false
gamerule pvp true
gamerule disableRaids true
gamerule disableElytraMovementCheck false
gamerule doFireTick false
gamerule randomTickSpeed 300
gamerule snowAccumulationHeight 20
execute store result score #mobs settings run gamerule doMobSpawning
execute if score #x settings matches 1 run gamerule doTileDrops true
$gamerule keepInventory $(keep)
say gamerule keepInventory true
scoreboard players set keepInventory settings 1
tag @s add doFireTick
execute store result score #raids settings run gamerule disableRaids
gamerule randomTickSpeed -1
execute store result score #fire settings run gamerule doFireTick
$gamerule disableRaids $(raids)
