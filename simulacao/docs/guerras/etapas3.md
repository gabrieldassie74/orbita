# Terceira rodada: regressão das crises

F3: versão anterior. G1: a qualidade limita só o que falta alcançar. G2: + ensino e tecnologia deixam de depender da renda.

## Crises (5 sementes x 30 anos)
```
F1    meses em crise 7352 entradas 537 {"instabilidade":213,"recessão":74,"dívida/inflação":250} | país-anos: acima do patamar 12% com queda 16%
       instabilidade medianas: crescimento -0.5 estab 13 dívida 114 inflação 9 renda 888
       recessão medianas: crescimento -2 estab 63 dívida 132 inflação 3 renda 44733
       dívida/inflação medianas: crescimento 0.5 estab 59 dívida 126 inflação 3 renda 9557
F3    meses em crise 12785 entradas 892 {"instabilidade":192,"recessão":326,"dívida/inflação":374} | país-anos: acima do patamar 39% com queda 31%
       instabilidade medianas: crescimento -1.3 estab 13 dívida 131 inflação 9 renda 843
       recessão medianas: crescimento -2.3 estab 57 dívida 140 inflação 3 renda 13542
       dívida/inflação medianas: crescimento -0.3 estab 57 dívida 137 inflação 3 renda 6277
G1    meses em crise 9651 entradas 709 {"instabilidade":203,"recessão":144,"dívida/inflação":362} | país-anos: acima do patamar 41% com queda 22%
       instabilidade medianas: crescimento -1.3 estab 14 dívida 128 inflação 9 renda 786
       recessão medianas: crescimento -1.9 estab 57 dívida 147 inflação 3 renda 7404
       dívida/inflação medianas: crescimento 0.2 estab 58 dívida 129 inflação 3 renda 6669
VA    meses em crise 9080 entradas 663 {"instabilidade":200,"recessão":131,"dívida/inflação":332} | país-anos: acima do patamar 49% com queda 23%
       instabilidade medianas: crescimento -1.5 estab 13 dívida 123 inflação 9 renda 805
       recessão medianas: crescimento -2 estab 57 dívida 139 inflação 3 renda 8867
       dívida/inflação medianas: crescimento 0 estab 58 dívida 130 inflação 3 renda 6500
VB    meses em crise 8325 entradas 598 {"instabilidade":172,"recessão":124,"dívida/inflação":302} | país-anos: acima do patamar 40% com queda 21%
       instabilidade medianas: crescimento -1.2 estab 14 dívida 120 inflação 9 renda 810
       recessão medianas: crescimento -2.1 estab 57 dívida 140 inflação 3 renda 7914
       dívida/inflação medianas: crescimento 0.5 estab 58 dívida 128 inflação 3 renda 6520
(VB = G2)
```
Razão de meses em crise com/sem instituições (12 sementes): F1 0.804, F3 0.915, G1 0.914, G2 0.839.

## Indicadores (5 sementes x 300 anos)
```

===== F3  auditoria 0,0,0,0,0
rivalidades 2025 85 {"intensificou":20,"diminuiu":45,"desapareceu":10,"igual":10} | novas [ 88, 89, 82, 84, 73 ]
resolvidas por diplomacia sem nunca ter guerra: 226 (2025: 30 ) | esfriaram sem acordo 233
troca de governo: rivalidades com mudança >=10 na relação em 2 anos 201 | mudança causada diretamente 317 {"aliviou":1017,"acirrou":622}
evitadas por terceiros {"dissuasão":520,"mediação":22}
guerras [ 7, 7, 6, 6, 10 ] 36 {"acordo+":12,"vitória":14,"acordo-":6,"impasse":4}
revanche 0 | agredido atacou o agressor 0 | só por erro 5 | superestimou>=10pp 11 | previsto 0.88 êxito 0.72
repetidas no mesmo par 5 {"disputa nova, aberta depois da guerra":5} | com tema diferente 5
participantes [ 19, 36, 21, 22, 41 ] total 63 | agressores 12
derrotados que perderam força 30 países 12 | recuperaram em 30 anos 21 países 12
líderes PIB por partida [
  'USA>CHN>IND',
  'USA>IND',
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND'
] total 3 
líderes influência [
  'USA>CHN>IND',
  'USA>IND',
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND'
] total 3
lidera aos 300: PIB IND,IND,IND,IND,IND infl IND,IND,IND,IND,IND | anos com IND líder [ 214, 244, 215, 251, 227 ]
semelhança: pares 0.22 beligerantes 0.3 | pares em todas [ 'RUS>UKR' ] | 3 primeiras [
  'RUS>UKR BGD>MMR RUS>MNG',
  'CHN>TWN RUS>UKR RUS>LVA',
  'CHN>TWN RUS>UKR RUS>UKR',
  'CHN>TWN ISR>PSE RUS>UKR',
  'CHN>TWN ISR>PSE RUS>UKR'
]

===== G1  auditoria 0,0,0,0,0
rivalidades 2025 85 {"intensificou":16,"diminuiu":44,"desapareceu":8,"igual":17} | novas [ 83, 80, 75, 80, 69 ]
resolvidas por diplomacia sem nunca ter guerra: 216 (2025: 34 ) | esfriaram sem acordo 218
troca de governo: rivalidades com mudança >=10 na relação em 2 anos 192 | mudança causada diretamente 301 {"aliviou":810,"acirrou":515}
evitadas por terceiros {"dissuasão":463,"mediação":17}
guerras [ 6, 6, 4, 10, 4 ] 30 {"vitória":15,"acordo+":10,"acordo-":4,"impasse":1}
revanche 0 | agredido atacou o agressor 0 | só por erro 6 | superestimou>=10pp 9 | previsto 0.89 êxito 0.83
repetidas no mesmo par 5 {"disputa nova, aberta depois da guerra":5} | com tema diferente 5
participantes [ 31, 20, 31, 33, 12 ] total 55 | agressores 8
derrotados que perderam força 29 países 14 | recuperaram em 30 anos 24 países 14
líderes PIB por partida [
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND'
] total 3 
líderes influência [
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND'
] total 3
lidera aos 300: PIB IND,IND,IND,IND,IND infl IND,IND,IND,IND,IND | anos com IND líder [ 238, 232, 228, 233, 197 ]
semelhança: pares 0.17 beligerantes 0.28 | pares em todas [] | 3 primeiras [
  'ISR>PSE IDN>PNG RUS>LVA',
  'CHN>TWN ISR>PSE RUS>UKR',
  'ISR>PSE RUS>UKR CHN>TJK',
  'CHN>TWN ISR>PSE RUS>UKR',
  'RUS>UKR RUS>UKR SRB>MKD'
]

===== G2  auditoria 0,0,0,0,0
rivalidades 2025 85 {"intensificou":20,"diminuiu":41,"igual":17,"desapareceu":7} | novas [ 78, 82, 84, 98, 71 ]
resolvidas por diplomacia sem nunca ter guerra: 233 (2025: 36 ) | esfriaram sem acordo 228
troca de governo: rivalidades com mudança >=10 na relação em 2 anos 193 | mudança causada diretamente 320 {"aliviou":990,"acirrou":667}
evitadas por terceiros {"dissuasão":473,"mediação":16}
guerras [ 4, 5, 7, 9, 6 ] 31 {"vitória":15,"acordo-":4,"acordo+":8,"impasse":4}
revanche 0 | agredido atacou o agressor 0 | só por erro 3 | superestimou>=10pp 7 | previsto 0.88 êxito 0.74
repetidas no mesmo par 7 {"disputa nova, aberta depois da guerra":7} | com tema diferente 4
participantes [ 24, 17, 30, 39, 11 ] total 54 | agressores 11
derrotados que perderam força 26 países 13 | recuperaram em 30 anos 20 países 12
líderes PIB por partida [
  'USA>CHN>IND',
  'USA>CHN>IND>IDN',
  'USA>CHN>IND',
  'USA>CHN>IND>IDN>ETH',
  'USA>CHN>IND'
] total 5 
líderes influência [
  'USA>CHN>IND>IDN',
  'USA>CHN>IND',
  'USA>CHN>IND',
  'USA>CHN>IND>IDN',
  'USA>CHN>IND'
] total 4
lidera aos 300: PIB IND,IDN,IND,ETH,IND infl IDN,IND,IND,IND,IND | anos com IND líder [ 222, 214, 233, 91, 211 ]
semelhança: pares 0.23 beligerantes 0.26 | pares em todas [ 'RUS>UKR' ] | 3 primeiras [
  'IND>NPL RUS>UKR RUS>LVA',
  'CHN>TWN ISR>PSE RUS>UKR',
  'RUS>UKR ISR>PSE ISR>PSE',
  'CHN>TWN ISR>PSE USA>IRN',
  'CHN>TWN RUS>UKR RUS>UKR'
]
F3 15 sementes, guerras 98 êxito do agressor 0.73 por semente 100,57,50,83,70,80,88,88,90,63,70,50,100,67,0 {"acordo agressor":31,"vitória agressor":41,"acordo defensor":19,"impasse":7}
  líder PIB aos 300 {"IND":13,"BGD":1,"NGA":1} já lideraram USA,CHN,IND,BGD,PAK,NGA
G2 15 sementes, guerras 99 êxito do agressor 0.71 por semente 75,100,71,78,50,50,50,75,71,75,75,100,83,60,63 {"vitória agressor":40,"acordo defensor":19,"acordo agressor":30,"impasse":8,"vitória defensor":2}
  líder PIB aos 300 {"IND":13,"IDN":1,"ETH":1} já lideraram USA,CHN,IND,IDN,ETH,PAK,JPN
```

## Investigações sobre G2 (sem alterar o jogo)
```
=== ÍNDIA: contrafactuais (líder aos 300 | anos de liderança da Índia)
como está  IND,IDN,IND,ETH,IND | 222,214,233,91,211
popIND     IND,IND,IND,MMR,ETH | 206,242,177,111,149 | já lideraram USA,CHN,IND,BGD,MMR,ETH
semOnda    IND,IND,IND,IND,IND | 241,237,238,242,177 | já lideraram USA,CHN,IND
tetoIgual  IND,IND,IND,ETH,IND | 209,241,205,163,143 | já lideraram USA,CHN,IND,ETH,NGA
=== decomposição Índia x segundo colocado (razões; PIB = população x renda)
ano 50 vs CHN: PIB 0.7 = pop 1.3 x renda 0.6 | vs CHN: PIB 0.5 = pop 1.8 x renda 0.3 | vs CHN: PIB 0.8 = pop 1.8 x renda 0.5 | vs CHN: PIB 0.7 = pop 1.2 x renda 0.5 | vs CHN: PIB 0.4 = pop 1.6 x renda 0.2
ano 100 vs CHN: PIB 1.5 = pop 1.3 x renda 1.2 | vs IDN: PIB 1.9 = pop 3.6 x renda 0.5 | vs CHN: PIB 3.0 = pop 2.5 x renda 1.2 | vs IDN: PIB 1.3 = pop 1.7 x renda 0.7 | vs USA: PIB 1.2 = pop 4.6 x renda 0.3
ano 200 vs IDN: PIB 2.1 = pop 1.1 x renda 1.9 | vs IDN: PIB 2.7 = pop 1.2 x renda 2.3 | vs BRA: PIB 3.7 = pop 4.4 x renda 0.8 | vs IDN: PIB 1.0 = pop 0.9 x renda 1.1 | vs CHN: PIB 7.9 = pop 7.7 x renda 1.0
ano 300 vs IDN: PIB 1.2 = pop 0.7 x renda 1.7 | vs IDN: PIB 0.8 = pop 0.5 x renda 1.5 | vs EGY: PIB 1.4 = pop 4.2 x renda 0.3 | vs ETH: PIB 0.8 = pop 1.3 x renda 0.6 | vs ZAF: PIB 16.6 = pop 26.9 x renda 0.6
  100 IND pop 1723 renda 52412 tec 100 ensino 120 estab 77 patamar 0.97
  100 USA pop 367 renda 65791 tec 100 ensino 105 estab 51 patamar 0.61
  100 CHN pop 845 renda 50665 tec 100 ensino 96 estab 66 patamar 0.58
  100 IDN pop 476 renda 67412 tec 100 ensino 120 estab 77 patamar 1.24
  100 NGA pop 636 renda 1138 tec 40 ensino 96 estab 59 patamar 0.89
  300 IND pop 1406 renda 658383 tec 100 ensino 120 estab 83 patamar 0.87
  300 USA pop 195 renda 463729 tec 100 ensino 105 estab 54 patamar 1.01
  300 CHN pop 118 renda 605671 tec 100 ensino 96 estab 63 patamar 0.67
  300 IDN pop 751 renda 486830 tec 100 ensino 120 estab 83 patamar 1.18
  300 NGA pop 483 renda 387531 tec 100 ensino 120 estab 77 patamar 1.19

=== GUERRAS (5 sementes)
guerras 31 | agressor nuclear 24 | alvo nuclear 0 | mediadas 23
agressor não nuclear: placar mínimo de cada guerra -3,0,0,0,0,0,0
agressor nuclear: placar mínimo -45,-45,-29,-24,-22,-22,-21,-3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
chance real <60% : 3 guerras, agressor venceu 0
chance real 60-85% : 9 guerras, agressor venceu 6
chance real >=85% : 19 guerras, agressor venceu 17
resultados por semente {"vit+":3,"acordo-":1} {"acordo+":1,"vit+":4} {"impasse":1,"vit+":3,"acordo+":2,"acordo-":1} {"acordo+":3,"vit+":4,"acordo-":1,"impasse":1} {"acordo+":2,"vit+":1,"impasse":2,"acordo-":1}

=== REVANCHE, por agredido (anos 1 a 40 após cada guerra)
NPL>IND vitória de IND     força agredido/agressor fim 0.09 10a 0.13 20a 0.14 40a 0.12 | anos: ocupado 15 trégua 0 mágoa<=20 13 livres 12 | melhor: chance 1% própria 13 apoio 11.3 (2) vs defesa 161.2 (aliados dele 37.4) nuc sim rel -86 causa revanche de  estab 59 dív 60 pib 0.002
UKR>RUS vitória de RUS     força agredido/agressor fim 0.20 10a 0.36 20a 0.41 40a 0.40 | anos: ocupado 19 trégua 0 mágoa<=20 13 livres 8 | melhor: chance 3% própria 34.7 apoio 22.4 (3) vs defesa 191 (aliados dele 78.4) nuc sim rel -75 causa revanche de  estab 75 dív 60 pib 0.205
LVA>RUS paz favorável a LV força agredido/agressor fim 0.20 10a 0.21 20a 0.22 40a 0.29 | anos: ocupado 0 trégua 9 mágoa<=20 34 livres 0
NPL>IND vitória de IND     força agredido/agressor fim 0.06 10a 0.08 20a 0.09 40a - | anos: ocupado 20 trégua 0 mágoa<=20 23 livres 0
TWN>CHN paz favorável a CH força agredido/agressor fim 0.18 10a 0.18 20a 0.19 40a 0.21 | anos: ocupado 0 trégua 9 mágoa<=20 16 livres 15 | melhor: chance 3% própria 17.6 apoio 26.6 (3) vs defesa 161.1 (aliados dele 16) nuc sim rel -70 causa revanche de  estab 72 dív 60 pib 0.055
PSE>ISR vitória de ISR     força agredido/agressor fim 0.15 10a 0.20 20a 0.24 40a 0.28 | anos: ocupado 23 trégua 0 mágoa<=20 13 livres 4 | melhor: chance 4% própria 7.3 apoio 6.8 (2) vs defesa 42.2 (aliados dele 7.6) nuc sim rel -86 causa revanche de  estab 60 dív 60 pib 0.02
UKR>RUS vitória de RUS     força agredido/agressor fim 0.11 10a 0.19 20a 0.24 40a 0.20 | anos: ocupado 22 trégua 0 mágoa<=20 22 livres 0
GEO>RUS vitória de RUS     força agredido/agressor fim 0.12 10a 0.20 20a 0.21 40a 0.26 | anos: ocupado 12 trégua 0 mágoa<=20 13 livres 15 | melhor: chance 2% própria 19.7 apoio 20.3 (3) vs defesa 162 (aliados dele 46) nuc sim rel -24 causa revanche de  estab 79 dív 60 pib 0.114
UKR>RUS vitória de RUS     força agredido/agressor fim 0.18 10a 0.27 20a 0.25 40a 0.26 | anos: ocupado 6 trégua 3 mágoa<=20 12 livres 19 | melhor: chance 2% própria 22 apoio 20.2 (3) vs defesa 180.4 (aliados dele 80.9) nuc sim rel -71 causa revanche de  estab 68 dív 60 pib 0.101
UKR>RUS cessar-fogo        força agredido/agressor fim 0.42 10a 0.32 20a 0.26 40a 0.22 | anos: ocupado 0 trégua 9 mágoa<=20 40 livres 0
PSE>ISR vitória de ISR     força agredido/agressor fim 0.15 10a 0.24 20a 0.29 40a 0.44 | anos: ocupado 7 trégua 12 mágoa<=20 0 livres 20 | melhor: chance 12% própria 10.9 apoio 9.3 (3) vs defesa 50.1 (aliados dele 19.4) nuc sim rel -100 causa disputa sobr estab 68 dív 60 pib 0.073
PSE>ISR paz favorável a IS força agredido/agressor fim 0.27 10a 0.36 20a 0.43 40a 0.46 | anos: ocupado 0 trégua 9 mágoa<=20 8 livres 23 | melhor: chance 13% própria 12 apoio 10.3 (3) vs defesa 51.1 (aliados dele 19.9) nuc sim rel -86 causa disputa sobr estab 66 dív 60 pib 0.066
HTI>DOM paz favorável a DO força agredido/agressor fim 0.24 10a 0.31 20a 0.31 40a 0.32 | anos: ocupado 0 trégua 9 mágoa<=20 16 livres 15 | melhor: chance 23% própria 9.8 apoio 11 (2) vs defesa 38.5 (aliados dele 0) nuc não rel -100 causa revanche de  estab 60 dív 60 pib 0.012
HTI>DOM vitória de DOM     força agredido/agressor fim 0.29 10a 0.40 20a 0.41 40a - | anos: ocupado 16 trégua 0 mágoa<=20 30 livres 0
LVA>RUS paz favorável a LV força agredido/agressor fim 0.35 10a 0.39 20a 0.42 40a - | anos: ocupado 0 trégua 9 mágoa<=20 23 livres 0
AFG>IRN vitória de IRN     força agredido/agressor fim 0.08 10a - 20a - 40a - | anos: ocupado 5 trégua 0 mágoa<=20 0 livres 0
TWN>CHN paz favorável a CH força agredido/agressor fim 0.17 10a 0.19 20a 0.20 40a 0.23 | anos: ocupado 0 trégua 9 mágoa<=20 16 livres 15 | melhor: chance 3% própria 15.8 apoio 22.6 (3) vs defesa 141.3 (aliados dele 12.5) nuc sim rel -96 causa revanche de  estab 71 dív 60 pib 0.048
PSE>ISR vitória de ISR     força agredido/agressor fim 0.14 10a 0.19 20a 0.20 40a 0.23 | anos: ocupado 15 trégua 0 mágoa<=20 13 livres 12 | melhor: chance 1% própria 6.4 apoio 3 (1) vs defesa 50.7 (aliados dele 11.7) nuc sim rel -100 causa revanche de  estab 16 dív 60 pib 0.011
IRN>USA paz favorável a US força agredido/agressor fim 0.18 10a 0.21 20a 0.24 40a 0.30 | anos: ocupado 0 trégua 9 mágoa<=20 16 livres 15 | melhor: chance 1% própria 8.6 apoio 21.2 (2) vs defesa 186 (aliados dele 40.1) nuc sim rel -61 causa revanche de  estab 72 dív 60 pib 0.06
EST>RUS paz favorável a ES força agredido/agressor fim 0.16 10a 0.19 20a 0.16 40a 0.15 | anos: ocupado 0 trégua 9 mágoa<=20 36 livres 0
UKR>RUS cessar-fogo        força agredido/agressor fim 0.26 10a 0.24 20a 0.22 40a 0.24 | anos: ocupado 0 trégua 9 mágoa<=20 40 livres 0
GUY>BRA paz favorável a BR força agredido/agressor fim 0.07 10a 0.09 20a 0.09 40a 0.09 | anos: ocupado 0 trégua 9 mágoa<=20 16 livres 15 | melhor: chance 1% própria 8.4 apoio 8.8 (1) vs defesa 181.4 (aliados dele 67.4) nuc não rel -72 causa disputa sobr estab 69 dív 60 pib 0.001
BLZ>GTM vitória de GTM     força agredido/agressor fim 0.24 10a 0.28 20a 0.28 40a 0.23 | anos: ocupado 6 trégua 3 mágoa<=20 15 livres 16 | melhor: chance 47% própria 5.7 apoio 10 (3) vs defesa 29.4 (aliados dele 4.1) nuc não rel -100 causa revanche de  estab 69 dív 60 pib 0.004
TKM>UZB vitória de UZB     força agredido/agressor fim 0.16 10a 0.26 20a 0.27 40a 0.24 | anos: ocupado 12 trégua 0 mágoa<=20 13 livres 15 | melhor: chance 57% própria 13.7 apoio 34.5 (5) vs defesa 62.8 (aliados dele 0) nuc não rel -80 causa revanche de  estab 65 dív 60 pib 0.01
TJK>UZB vitória de UZB     força agredido/agressor fim 0.32 10a 0.54 20a 0.62 40a - | anos: ocupado 14 trégua 0 mágoa<=20 4 livres 13 | melhor: chance 78% própria 32 apoio 35.6 (5) vs defesa 64.4 (aliados dele 0) nuc não rel -100 causa revanche de  estab 69 dív 60 pib 0.237
TWN>CHN paz favorável a CH força agredido/agressor fim 0.14 10a 0.16 20a 0.18 40a 0.20 | anos: ocupado 0 trégua 9 mágoa<=20 16 livres 15 | melhor: chance 2% própria 15.5 apoio 22.4 (3) vs defesa 183.5 (aliados dele 35.4) nuc sim rel -69 causa revanche de  estab 70 dív 60 pib 0.026
UKR>RUS vitória de RUS     força agredido/agressor fim 0.22 10a 0.26 20a 0.24 40a 0.24 | anos: ocupado 4 trégua 5 mágoa<=20 13 livres 18 | melhor: chance 4% própria 22 apoio 23.8 (3) vs defesa 152.1 (aliados dele 42) nuc sim rel -97 causa revanche de  estab 44 dív 60 pib 0.102
UKR>RUS cessar-fogo        força agredido/agressor fim 0.21 10a 0.23 20a 0.34 40a 0.40 | anos: ocupado 0 trégua 19 mágoa<=20 35 livres 0
UKR>RUS cessar-fogo        força agredido/agressor fim 0.29 10a 0.37 20a 0.37 40a 0.34 | anos: ocupado 0 trégua 9 mágoa<=20 40 livres 0
BLZ>MEX paz favorável a ME força agredido/agressor fim 0.10 10a 0.11 20a 0.11 40a 0.09 | anos: ocupado 0 trégua 9 mágoa<=20 22 livres 9 | melhor: chance 10% própria 5.1 apoio 10 (2) vs defesa 64.7 (aliados dele 7.3) nuc não rel -100 causa revanche de  estab 61 dív 60 pib 0.001
UKR>RUS paz favorável a UK força agredido/agressor fim 0.42 10a 0.60 20a 0.66 40a 0.72 | anos: ocupado 0 trégua 9 mágoa<=20 33 livres 0

=== reconstrução: força do agredido (mediana, relativa ao fim da guerra), com e sem ajuda
com 10a: própria x1.31, agredido/agressor 0.24 (n=30) | 20a: própria x1.45, agredido/agressor 0.24 (n=30) | 40a: própria x1.70, agredido/agressor 0.24 (n=26)
sem 10a: própria x1.26, agredido/agressor 0.24 (n=39) | 20a: própria x1.33, agredido/agressor 0.24 (n=38) | 40a: própria x1.42, agredido/agressor 0.25 (n=36)
mesma guerra nas duas versões: 9 ganho de força aos 10 anos com ajuda 1.05,1.07,1.13,1.00,1.13,1.10,1.12,1.08,1.06

=== INSTITUIÇÕES
ONU            processos 217 aprovados 148 | sem líder 165 | por sucessora 52 | anos sem a função por semente 0,0,0,0,0
FMI            processos 924 aprovados 578 | sem líder 0 | por sucessora 0 | anos sem a função por semente 186,64,159,83,0
Banco Mundial  processos 319 aprovados 319 | sem líder 0 | por sucessora 1 | anos sem a função por semente 0,142,182,0,231
OMS            processos 419 aprovados 419 | sem líder 0 | por sucessora 104 | anos sem a função por semente 0,0,0,0,182
OMC            processos 676 aprovados 0 | sem líder 0 | por sucessora 0 | anos sem a função por semente -,-,-,-,-
OPEP           processos 168 aprovados 168 | sem líder 0 | por sucessora 0 | anos sem a função por semente -,-,-,-,-
Conselho de Segurança: pedidos 14,14,16,21,26 sem organização com a função ONU 0,0,0,0,0
paridade (demais países sem estabilidade/ensino acima dos cinco): líder aos 300 IND,IND,IND,IDN,IND
```
Testes em G2: 66 de 66, sem mudança nos testes nesta rodada.
