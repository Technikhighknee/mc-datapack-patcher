# Clouds without these fields used to be invisible and to disappear in the first tick.
data merge entity @s {Duration:0,Radius:0.0f,WaitTime:0,ReapplicationDelay:0}
return run execute at @s if block ~ ~ ~ stone run data get entity @s Pos[1]
