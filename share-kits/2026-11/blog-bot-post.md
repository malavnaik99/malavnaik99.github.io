---
id: -202611
title: 'Dublin Bikes in numbers: November 2026'
slug: dublin-bikes-in-numbers-november-2026
description: When and where Dubliners picked up Dublinbikes during November 2026, and what rain did to it, from my open bikes and weather data.
tags:
- dublin
- dublinbikes
- opendata
- dataengineering
image: images/bikes-report/2026-11.png
image_alt: Bar chart of average estimated Dublinbikes pickups per hour by hour of day, November 2026. The busiest hour is 08:00–09:00 with 332 pickups on average.
platforms:
- blog
- devto
- linkedin
- medium
linkedin_intro: New Dublin Bikes numbers for November 2026. Grangegorman Lower (Central) averaged just 3.9% of its docks holding a bike, so it was usually empty. Charlemont Place was the busiest station again, with about 2,055 estimated pickups.
status: ready
---
# Dublin Bikes in numbers: November 2026

![Bar chart of average estimated Dublinbikes pickups per hour by hour of day, November 2026. The busiest hour is 08:00–09:00 with 332 pickups on average.](../images/bikes-report/2026-11.png)

Grangegorman Lower (Central) averaged just 3.9% of its docks holding a bike, so it was usually empty. Charlemont Place was the busiest station again, with about 2,055 estimated pickups.

The numbers for November 2026, from my open Dublin Bikes and weather pipeline:

- About **87,319** estimated pickups across 113 stations, roughly 2,912 a day.
- Busiest hour: **08:00–09:00**, about 332 pickups on average.

## Busiest stations

| Station | Estimated pickups | Docks with a bike |
|---|---|---|
| Charlemont Place | 2,055 | 45.3% |
| Grand Canal Dock | 1,860 | 53.4% |
| Princes Street / O'Connell Street | 1,508 | 69.2% |
| Fownes Street Upper | 1,476 | 68.3% |
| Benson Street | 1,463 | 27.2% |

## Quietest stations

| Station | Estimated pickups | Docks with a bike |
|---|---|---|
| Grangegorman Lower (Central) | 108 | 3.9% |
| Kilmainham Lane | 203 | 18.9% |
| Grangegorman Lower (North) | 212 | 5.1% |
| Mount Brown | 248 | 20.2% |
| Hardwicke Place | 257 | 5.9% |

## Where to find a bike

| Usually full | Docks with a bike |
|---|---|
| Dame Street | 73.9% |
| Smithfield North | 70.5% |
| Barrow Street | 70.3% |
| Custom House | 69.4% |
| Princes Street / O'Connell Street | 69.2% |

| Usually empty | Docks with a bike |
|---|---|
| Grangegorman Lower (Central) | 3.9% |
| Grangegorman Lower (South) | 4.4% |
| Grangegorman Lower (North) | 5.1% |
| Eccles Street East | 5.4% |
| Hardwicke Place | 5.9% |

## What rain did

| Weather | Hours | Average estimated pickups per hour |
|---|---|---|
| Rainy (0.1 mm or more) | 96 | 106 |
| Dry (0 mm) | 430 | 143 |

## How the numbers are made

Every 15 minutes my pipeline records how many bikes each station has. When a station has fewer bikes than at the previous snapshot, the difference counts as pickups, so these are estimates: bikes moved by the rebalancing vans count too. The data is open on Hugging Face ([raw](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-raw), [modelled](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts), CC BY 4.0). Sources: Dublinbikes feed (Dublin City Council / JCDecaux) and Met Éireann.

Every edition and the running totals: [Dublin Bikes statistics](https://malavnaik.com/dublin-bikes/).
