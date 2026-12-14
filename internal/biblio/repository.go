package biblio

type Repository interface {
	Lookup(itemCode string) (Entry, bool, error)
	Count() (int, error)
}
