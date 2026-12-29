import { useSpace } from '../lib/workspace'
import { Add, PageTitle } from '../components/Elements'
import { ReviewList } from './Overview'

export function Reviews() {
  const { me } = useSpace()
  return (
    <>
      <PageTitle
        label="Approvals"
        hint={
          me.role === 'Client'
            ? 'Review a submission and share your decision.'
            : 'Track each submission, client decision and revision.'
        }
      >
        {me.role !== 'Client' && <Add kind="reviews">Submit work</Add>}
      </PageTitle>
      <section className="card block">
        <ReviewList />
      </section>
    </>
  )
}
