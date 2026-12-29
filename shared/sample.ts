import { colors, type Snapshot, type Task } from './contracts'
import { day } from './dates'

// All data is fictional. Generate isolated records for every demo workspace.
export function sample(): Snapshot {
  const id = () => crypto.randomUUID()
  const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString()
  const base = (days = 0) => ({ id: id(), version: 1, createdAt: ago(days) })
  const clients = [
    'Verdant Labs',
    'Orbit Finance',
    'Forma Studio',
    'Wavelength',
    'Petal & Co',
    'Mono Works',
  ].map((name, i) => ({
    ...base(125 - i),
    name,
    email: 'contact' + i + '@example.test',
    contact: ['Sofia Lewis', 'Max Cole', 'Lucy Diaz', 'James Wu', 'Asha Roy', 'Kai Lee'][i],
    color: colors[i],
  }))
  const team = ['Hima Rafai', 'Leo Bennett', 'Maya Chen', 'Noah Silva', 'Sofia Lewis'].map(
    (name, i) => ({
      id: id(),
      name,
      email: id() + '@example.test',
      role: i === 0 ? 'Admin' : i === 4 ? 'Client' : 'Member',
      active: true,
      clientId: i === 4 ? clients[0].id : null,
    }),
  )
  const titles = [
    'Website redesign',
    'Mobile banking app',
    'Brand identity',
    'Analytics dashboard',
    'Spring campaign',
    'Product launch',
  ]
  const projects: Snapshot['projects'] = titles.map((name, i) => ({
    ...base([26, 39, 48, 34, 23, 50][i]),
    name,
    clientId: clients[i].id,
    due: day([6, 9, 12, 14, 18, 20][i]),
    status: i === 2 ? 'In review' : 'In progress',
    budget: [840000, 1260000, 380000, 620000, 350000, 480000][i],
    description: [
      'Rebuild the marketing website with a faster product catalogue and a simpler enquiry form.',
      'Design a more accessible mobile experience for payments and transaction history.',
      'A new visual system, from the wordmark to the client presentation kit.',
      'Give account teams a clear view of growth, retention and pipeline.',
      'Prepare launch visuals for the spring collection.',
      'Coordinate creative production and the release of the new collection.',
    ][i],
  }))
  const tasks: Task[] = []
  const names = [
    'Finalize homepage mockups',
    'Review onboarding flow',
    'Send brand guidelines',
    'Prepare weekly report',
    'Plan creative workshop',
    'Schedule launch review',
  ]
  const pieces = [
    'Confirm the project scope',
    'Gather references',
    'Map customer journeys',
    'Build first prototype',
    'Review accessibility',
    'Check mobile layouts',
    'Run usability tests',
    'Prepare handover',
    'Send final files',
  ]
  projects.forEach((p, i) => {
    const total = [8, 10, 10, 8, 5, 4][i],
      count = [6, 6, 9, 3, 2, 1][i]
    const dates = [1, 3, 4, 6, 8, 11, 13, 15, 17]
    for (let j = 0; j < total; j++) {
      const first = j === count
      tasks.push({
        ...base(first ? i / 50 + 0.01 : dates[j % 9]),
        projectId: p.id,
        name: first ? names[i] : pieces[j - (j > count ? 1 : 0)],
        due: day(first && i < 4 ? 0 : j < count ? -dates[j % 9] : i + 2 + j - count),
        status:
          j < count
            ? 'Done'
            : first
              ? i === 2
                ? 'In review'
                : i === 4
                  ? 'Backlog'
                  : i === 5
                    ? 'To do'
                    : 'In progress'
              : j === total - 1
                ? 'Backlog'
                : 'To do',
        priority: i === 0 || i === 2 ? 'High' : i === 3 ? 'Low' : 'Medium',
        assigneeId: team[first ? 0 : ((j + i) % ((i % 3) + 1)) + 1].id,
        minutes: j < count ? 75 : 0,
      })
    }
  })
  const invoices = [3200, 4800, 1950, 2700, 1200, 4160, 1900, 2250, 3750, 1800, 2100, 1500].map(
    (price, i) => ({
      ...base(5 + i * 7),
      projectId: projects[i % 6].id,
      number: 'INV-' + (1042 - i),
      name: titles[i % 6] + (i < 6 ? ' delivery' : ' deposit'),
      amount: price * 100,
      due: day(11 - i * 7),
      paidAt: i < 2 ? null : ago((i - 2) * 7 + 1),
    }),
  )
  const reviews = projects.slice(0, 3).map((p, i) => ({
    ...base(i + 0.5),
    projectId: p.id,
    name: ['Homepage concept', 'Onboarding prototype', 'Primary wordmark'][i],
    description: [
      'Please confirm the editorial direction for the homepage. The new layout leads with the product finder and keeps the enquiry form to one page.',
      'Please review the three-step setup before the next round of user testing.',
      'The wordmark and supporting palette for the final brand guide.',
    ][i],
    round: 1,
    feedback: i === 2 ? 'Ready for the brand guide.' : '',
    status: i === 2 ? 'Approved' : 'Pending',
    decidedBy: i === 2 ? 'Lucy Diaz' : null,
    decidedAt: i === 2 ? ago(1) : null,
    hasFile: false,
    url: '',
  }))
  const events = [
    'submitted Homepage concept',
    'completed Check mobile layouts',
    'added a comment to Website redesign',
    'issued invoice INV-1042',
    'updated Brand identity',
  ].map((action, i) => ({
    id: id(),
    actor: team[(i + 1) % 4].name,
    action,
    resourceId: projects[i % 6].id,
    createdAt: ago([0.003, 0.04, 0.07, 0.24, 1][i]),
  }))
  return {
    workspace: { id: id(), name: 'Mora Studio', currency: 'USD', demo: true },
    me: team[0],
    team,
    clients,
    projects,
    tasks,
    invoices,
    reviews,
    events,
    expenses: [{ ...base(3), projectId: projects[0].id, name: 'Photography', amount: 42500 }],
    comments: [
      {
        id: id(),
        projectId: projects[0].id,
        authorId: team[2].id,
        body: 'The homepage concept is ready for review. Shall we keep the shorter enquiry form?',
        createdAt: ago(0.07),
      },
    ],
  }
}
