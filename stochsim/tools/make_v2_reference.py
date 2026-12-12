"""Runs 500 Tellurium Gillespie simulations of the V2 model and writes reference/v2_tellurium.csv.
Usage: pip install tellurium numpy; python tools/make_v2_reference.py"""
import numpy as np, tellurium as te
N, T, DT = 500, 20, 0.5
M = int(round(T / DT))
r = te.loada(open('reference/v2.ant').read())
names = ['A', 'B', 'C']
r.setIntegrator('gillespie')
r.integrator.variable_step_size = False
runs = []
for i in range(N):
    r.reset()
    r.integrator.seed = 1000 + i
    res = r.simulate(0, T, M + 1, selections=['time'] + names)
    runs.append(np.array(res)[:, 1:])
runs = np.array(runs)  # N x (M+1) x species
t = np.linspace(0, T, M + 1)
cols = ['time'] + [f'{s}_{k}' for s in names for k in ('mean', 'sd')]
rows = []
for j in range(M + 1):
    row = [t[j]]
    for i in range(len(names)):
        row += [runs[:, j, i].mean(), runs[:, j, i].std(ddof=1)]
    rows.append(row)
np.savetxt('reference/v2_tellurium.csv', rows, delimiter=',', header=','.join(cols), comments='')
