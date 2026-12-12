export const examples = {
  example: `# Comments start with a hash
J1: A + B -> C; k1
J2: C -> A + B; k2
J3: 2 A -> D; k3           # integer stoichiometry
J4: -> A; k4               # synthesis from nothing
J5: D -> ; k5              # degradation to nothing
$X -> A; k6                # $ = amount never changes

A = 100
B = 50
C = 0
D = 0
X = 10

k1 = 0.001
k2 = 0.1
k3 = 0.0005
k4 = 2
k5 = 0.05
k6 = 0.2
`,
  v1: `# V1: birth-death. Steady state is Poisson with mean k_syn/k_deg = 20
-> A; k_syn
A -> ; k_deg
A = 0
k_syn = 2
k_deg = 0.1
`,
  v2: `# V2: reversible binding plus synthesis
J1: A + B -> C; k1
J2: C -> A + B; k2
J3: -> A; k3
A = 50
B = 30
C = 0
k1 = 0.01
k2 = 0.1
k3 = 1
`,
};
