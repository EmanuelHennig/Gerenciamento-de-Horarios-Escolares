import time
import pygad

NUM_GERACOES        = 200    
TAM_POPULACAO       = 50    
TAXA_MUTACAO        = 12    
NUM_PAIS_CRUZAMENTO = 20     
ELITISMO            = 4     

PESO_FORTE          = 100   
PESO_CAPACIDADE     = 5     
PESO_DISPONIBILIDADE = 3    
PESO_JANELA         = 1      

def _dimensoes(dados):
    num_dias     = len(dados["dias"])
    num_periodos = len(dados["periodos"])
    num_salas    = len(dados["salas"])
    num_aulas    = len(dados["aulas"])
    return num_dias, num_periodos, num_dias * num_periodos, num_salas, num_aulas


def _decodificar_gene(gene, num_salas, num_periodos):
    slot = gene // num_salas
    sala = gene % num_salas
    return slot, sala, slot // num_periodos, slot % num_periodos


def avaliar(dados, solution):
    
    _, num_periodos, _, num_salas, _ = _dimensoes(dados)
    aulas = dados["aulas"]
    salas = dados["salas"]
    dias_lbl = dados["dias"]
    periodos_lbl = dados["periodos"]
    disponibilidade = dados.get("disponibilidade", {})

    prof_slot, turma_slot, sala_slot = {}, {}, {}
    agenda_prof = {}

    capacidade = 0  
    fora_disp = 0    

    for i, gene in enumerate(solution):
        slot, sala_idx, dia, periodo = _decodificar_gene(int(gene), num_salas, num_periodos)
        prof = aulas[i]["professor"]
        turma = aulas[i]["turma"]

        prof_slot[(prof, slot)]     = prof_slot.get((prof, slot), 0) + 1
        turma_slot[(turma, slot)]   = turma_slot.get((turma, slot), 0) + 1
        sala_slot[(sala_idx, slot)] = sala_slot.get((sala_idx, slot), 0) + 1

        if salas[sala_idx]["capacidade"] < aulas[i]["tamanho"]:
            capacidade += 1

        if prof in disponibilidade:
            par = [dias_lbl[dia], periodos_lbl[periodo]]
            if par not in [list(x) for x in disponibilidade[prof]]:
                fora_disp += 1

        agenda_prof.setdefault(prof, {}).setdefault(dia, []).append(periodo)

    fortes = sum(c - 1 for grupo in (prof_slot, turma_slot, sala_slot)
                 for c in grupo.values() if c > 1)

    janelas = 0
    for dias_do_prof in agenda_prof.values():
        for periodos_usados in dias_do_prof.values():
            if len(periodos_usados) > 1:
                vao = max(periodos_usados) - min(periodos_usados)
                janelas += vao - (len(periodos_usados) - 1)

    fitness = -(fortes * PESO_FORTE
                + capacidade * PESO_CAPACIDADE
                + fora_disp * PESO_DISPONIBILIDADE
                + janelas * PESO_JANELA)
    fracas = capacidade + fora_disp + janelas
    return fitness, fortes, fracas


def _indices_em_conflito(dados, solution):
    _, num_periodos, _, num_salas, _ = _dimensoes(dados)
    aulas = dados["aulas"]

    grupos = {}  
    for i, gene in enumerate(solution):
        slot, sala_idx, _, _ = _decodificar_gene(int(gene), num_salas, num_periodos)
        prof, turma = aulas[i]["professor"], aulas[i]["turma"]
        grupos.setdefault(("prof", prof, slot), []).append(i)
        grupos.setdefault(("turma", turma, slot), []).append(i)
        grupos.setdefault(("sala", sala_idx, slot), []).append(i)

    conflitantes = set()
    for indices in grupos.values():
        if len(indices) > 1:
            conflitantes.update(indices)
    return conflitantes


def resolver(dados):

    _, num_periodos, num_slots, num_salas, num_aulas = _dimensoes(dados)

    ag_cfg = dados.get("ag", {})
    num_geracoes = int(ag_cfg.get("geracoes", NUM_GERACOES))
    tam_pop      = int(ag_cfg.get("populacao", TAM_POPULACAO))
    taxa_mut     = float(ag_cfg.get("mutacao", TAXA_MUTACAO))
    elitismo_on  = bool(ag_cfg.get("elitismo", True))

    tam_pop   = max(4, tam_pop)
    num_pais  = max(2, min(NUM_PAIS_CRUZAMENTO, tam_pop))
    keep_elit = min(ELITISMO, tam_pop - 1) if elitismo_on else 0
    k_torneio = max(2, min(3, num_pais))

    def fitness_func(ga_instance, solution, solution_idx):
        return avaliar(dados, solution)[0]

    ga = pygad.GA(
        num_generations=num_geracoes,
        num_parents_mating=num_pais,
        fitness_func=fitness_func,
        sol_per_pop=tam_pop,
        num_genes=num_aulas,
        gene_type=int,
        gene_space=range(num_slots * num_salas),  
        parent_selection_type="tournament",       
        K_tournament=k_torneio,
        keep_elitism=keep_elit,                   
        crossover_type="single_point",            
        mutation_type="random",                    
        mutation_percent_genes=taxa_mut,
        suppress_warnings=True,
    )

    inicio = time.perf_counter()
    ga.run()
    tempo_ms = round((time.perf_counter() - inicio) * 1000, 1)

    solution = ga.best_solution()[0]
    historico = [float(x) for x in ga.best_solutions_fitness]
    conflitantes = _indices_em_conflito(dados, solution)

    grade = []
    for i, gene in enumerate(solution):
        _, sala_idx, dia, periodo = _decodificar_gene(int(gene), num_salas, num_periodos)
        aula = dados["aulas"][i]
        grade.append({
            "disciplina": aula["disciplina"],
            "professor": _nome_prof(dados, aula["professor"]),
            "turma": aula["turma"],
            "sala": dados["salas"][sala_idx]["nome"],
            "dia": dados["dias"][dia],
            "periodo": dados["periodos"][periodo],
            "conflito": i in conflitantes,
        })

    fitness, fortes, fracas = avaliar(dados, solution)
    resumo = {
        "fitness": float(fitness),
        "violacoes_fortes": int(fortes),
        "violacoes_fracas": int(fracas),
        "geracoes": num_geracoes,
        "tempo_ms": tempo_ms,
        "parametros": {
            "populacao": tam_pop,
            "geracoes": num_geracoes,
            "mutacao": taxa_mut,
            "elitismo": elitismo_on,
        },
    }
    return grade, resumo, historico


def _nome_prof(dados, prof_id):
    for p in dados["professores"]:
        if p["id"] == prof_id:
            return p["nome"]
    return prof_id
