#!/bin/bash
for t in "Moradabad" "Jandiala Guru" "Bidar" "Pembarthi" "Karimnagar" "Kondagaon" "Cuttack" "Sarthebari" "Swamimalai" "Aranmula" "Thanjavur" "Varanasi" "Srinagar" "Pratapgarh, Rajasthan" "Nirona" "Datia" "Dariyapur" "Nagercoil" "Budithi" "Jaipur" "Hupari" "Kumbakonam" "Tikamgarh"; do
  curl -sG -A "museum-catalogue/1.0" "https://en.wikipedia.org/w/api.php" --data-urlencode "action=query" --data-urlencode "prop=coordinates|pageprops|description" --data-urlencode "redirects=1" --data-urlencode "titles=$t" --data-urlencode "format=json" -o "$(echo "$t" | tr ' ,' '__').json"
  sleep 0.3
done
