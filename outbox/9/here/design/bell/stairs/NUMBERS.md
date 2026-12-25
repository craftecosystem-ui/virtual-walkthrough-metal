# What the plan asks of the stairs, in numbers

Written by `make/measure.py` from `plan.json`. West and east have the same numbers.

| Flight | from, to (m) | rise | length on the slope part | slope, mean and steepest | risers | rise each | going | three paces of | feet off the plan's slope, at most |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| fire to mouth | -9 to 0 | 9.00 | 72.0 | 12.5 %, 12.8 % | 50 | 180 mm | 1.44 m | 0.60 m | 90 mm |
| mouth to house | 0 to 8.6 | 8.60 | 70.1 | 12.3 %, 12.3 % | 48 | 179 mm | 1.46 m | 0.61 m | 90 mm |
| house to market | 8.6 to 15.4 | 6.80 | 70.1 | 9.7 %, 9.7 % | 46 | 148 mm | 1.52 m | 0.61 m | 74 mm |
| market to field | 15.4 to 20.8 | 5.40 | 79.9 | 6.8 %, 7.7 % | 50 | 108 mm | 1.60 m | 0.60 m | 54 mm |
| field to voice | 20.8 to 29.8 | 9.00 | 82.2 | 10.9 %, 11.0 % | 55 | 164 mm | 1.50 m | 0.61 m | 82 mm |
| voice to body | 29.8 to 40.4 | 10.60 | 85.1 | 12.5 %, 12.9 % | 59 | 180 mm | 1.44 m | 0.60 m | 90 mm |
| body to sky | 40.4 to 46.4 | 6.00 | 81.1 | 7.4 %, 7.5 % | 51 | 118 mm | 1.59 m | 0.61 m | 59 mm |
| sky to lamp | 46.4 to 56 | 9.60 | 79.7 | 12.0 %, 12.9 % | 55 | 175 mm | 1.45 m | 0.60 m | 87 mm |

Flights over 12.5 % start sooner and end later than the plan's line (its flat ends are 6 degrees each):

| Flight | steepest in the plan | flat ends now | steepest now | feet off the plan's line, at most | drawplate at the foot, at the top (degrees) | level floor kept from the landing's axis to the first riser, foot and top |
|---|---:|---:|---:|---:|---:|---:|
| fire | 12.8 % | 3.69 degrees | 12.50 % | 206 mm | 5.01, 174.99 | 2.26 m, 2.26 m |
| voice | 12.9 % | 3.22 degrees | 12.50 % | 255 mm | 4.35, 175.66 | 2.31 m, 2.29 m |
| sky | 12.9 % | 3.37 degrees | 12.50 % | 229 mm | 4.58, 175.44 | 2.35 m, 2.19 m |

| Between two flights one above the other, floor to floor | least |
|---|---:|
| fire, mouth | 8.60 m |
| mouth, house | 6.80 m |
| house, market | 6.45 m |
| market, field | 5.87 m |
| field, voice | 9.00 m |
| voice, body | 6.00 m |
| body, sky | 6.00 m |

Doors at the foot, links and landings at the top: market-up-west: door [-2.083, 23.8091] [-3.0913, 23.802] at t [0.0278 0.0411], [0.05  0.006] m off the line; market-up-east: door [2.083, -23.8091] [3.0913, -23.802] at t [0.0278 0.0411], [0.05  0.006] m off the line
