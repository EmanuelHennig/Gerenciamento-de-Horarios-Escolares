# Gerador automático de horários escolares (Algoritmo Genético)

MVP que demonstra um **Algoritmo Genético (AG)** resolvendo o problema de
*timetabling* (montagem de grade escolar). O objetivo é mostrar a IA funcionando,
não um produto completo.

## Stack

- **Backend:** Python 3 + Flask
- **Algoritmo Genético:** [PyGAD](https://pygad.readthedocs.io/)
- **Frontend:** HTML + JavaScript puro (sem framework, sem build, sem CDN). O
  gráfico de convergência é desenhado num `<canvas>` à mão.
- **Dados:** um JSON de exemplo (`data.json`), sem banco de dados

## Estrutura

```
horarios-ag/
├── app.py              # Flask: serve o index.html e expõe /resolver e /dados
├── ga.py               # Algoritmo Genético (PyGAD) + função de fitness
├── data.json           # instância de exemplo (pequena)
├── templates/
│   └── index.html      # frontend: cadastro por formulários + grade + gráfico
├── static/
│   ├── app.js          # toda a lógica do frontend (estado, formulários, canvas)
│   └── style.css       # estilos
├── requirements.txt    # flask, pygad
└── README.md
```

## Como instalar e rodar

```bash
cd horarios-ag
pip install -r requirements.txt
python app.py
```

Depois abra **http://localhost:5000** no navegador. A instância de exemplo já vem
**carregada nos formulários**. Edite o que quiser, clique em **"Gerar grade"** e veja:

- o **gráfico de convergência** (melhor *fitness* por geração) animado ponto a ponto;
- o **painel de métricas** (fitness final, violações fortes/fracas, gerações, tempo e
  parâmetros usados);
- a **grade** numa tabela (linhas = períodos, colunas = dias), com botões para
  alternar a visão por **turma**, **professor** ou **sala**. Células em conflito forte
  aparecem destacadas em vermelho.

## Interface (cadastro por formulário)

Não é preciso editar JSON na mão. A UI tem uma seção por entidade, cada uma com
formulário de adicionar e lista com botões **editar/remover**:

- **Professores:** nome, disciplinas que leciona e **disponibilidade** (grade de
  checkboxes dia × período marcando quando ele pode dar aula).
- **Disciplinas/turmas:** disciplina, professor (select dos cadastrados), turma e tamanho.
- **Salas:** nome e capacidade.
- **Configuração da grade:** número de dias e de períodos.

O estado vive em memória no JavaScript; ao clicar em *Gerar grade*, o JSON é montado
internamente e enviado via `POST /resolver`. Os botões **Exportar JSON** e
**Importar JSON** servem para salvar/carregar instâncias (apoio, não a entrada principal).

Um **painel de resumo do problema** (nº de professores, disciplinas, salas, slots,
aulas a alocar e capacidade total) é atualizado a cada cadastro, e há um **aviso de
viabilidade** que alerta, antes de rodar, se há mais aulas do que posições
(`slots × salas`).

## Parâmetros do AG (ajustáveis pela interface)

São editáveis na tela e enviados ao backend a cada execução (com fallback para os
padrões definidos no topo de `ga.py`):

| Parâmetro   | Padrão        |
|-------------|---------------|
| População   | 50            |
| Gerações    | 200           |
| Mutação     | ~12% dos genes|
| Elitismo    | ligado (4 melhores) |

O backend também devolve o **histórico do melhor fitness por geração** (capturado de
`best_solutions_fitness` do PyGAD), que alimenta o gráfico de convergência.

## Como o problema é modelado

- **Slots:** 5 dias × 4 períodos = **20 slots** (dia × período).
- **Aulas:** cada aula tem professor, turma e tamanho e precisa receber um par
  **(slot, sala)**.
- **Codificação:** o indivíduo é um vetor de inteiros, **um gene por aula**. O gene
  está em `[0, num_slots × num_salas)` e é decodificado assim:

  ```
  slot = gene // num_salas       sala    = gene % num_salas
  dia  = slot // num_periodos    periodo = slot % num_periodos
  ```

## Como o AG trata restrições FORTES vs. FRACAS

O **fitness começa em 0 e subtrai penalidades** — quanto mais próximo de 0, melhor.
A diferença entre os dois tipos de restrição está apenas no **peso** da penalidade:

- **Restrições fortes** (peso alto, `-100` por violação): representam conflitos que
  **nunca** podem ocorrer numa grade válida. São elas:
  - professor em duas aulas no mesmo slot;
  - turma em duas aulas no mesmo slot;
  - sala ocupada por duas aulas no mesmo slot.

  O peso alto faz com que qualquer solução com conflito tenha fitness muito ruim,
  então o AG é fortemente empurrado a **eliminá-los primeiro**. A meta é **zero
  violações fortes**.

- **Restrições fracas** (peso baixo, `-1` a `-5` por violação): são preferências de
  qualidade — desejáveis, mas toleráveis. São elas:
  - sala com capacidade menor que o tamanho da turma (`-5`);
  - aula fora da disponibilidade/preferência do professor (`-3`);
  - "janelas" (períodos vazios) na agenda do professor no mesmo dia (`-1`).

  Como o peso é baixo, o AG só passa a otimizá-las **depois** de já ter resolvido as
  fortes — refinando a qualidade da grade sem nunca preferir uma solução com conflito.

Essa hierarquia de pesos é o mecanismo central: ela transforma um problema com
restrições "duras" e "macias" em uma **única função objetivo** que o AG sabe
maximizar (ou, no nosso caso, minimizar a penalidade).

## Operadores do AG

Além dos parâmetros editáveis na interface (tabela acima), o `ga.py` usa estes
operadores fixos do PyGAD:

| Operador    | Configuração   |
|-------------|----------------|
| Seleção     | torneio (K=3)  |
| Cruzamento  | um ponto       |
| Mutação     | aleatória      |

Esses valores bastam para zerar os conflitos fortes na instância pequena de exemplo.

Esses valores bastam para zerar os conflitos fortes na instância pequena de exemplo.
