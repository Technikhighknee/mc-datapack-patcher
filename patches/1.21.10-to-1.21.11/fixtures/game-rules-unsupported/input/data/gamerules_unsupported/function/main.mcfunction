gamerule doFireTick true
gamerule allowFireTicksAwayFromPlayer true
execute store result score #fire settings run gamerule doFireTick
$gamerule $(rule) true
$gamerule disableRaids $(value)
