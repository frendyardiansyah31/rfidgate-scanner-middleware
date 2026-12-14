package decision

type Reason string

const (
	ReasonLoanValid     Reason = "LOAN_VALID"
	ReasonNotLoan       Reason = "NOT_LOAN"
	ReasonUnknownRFID   Reason = "UNKNOWN_RFID"
	ReasonTimeout       Reason = "TIMEOUT"
)
