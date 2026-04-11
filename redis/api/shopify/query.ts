export const GET_ORDER = `
  query GetOrder($id: ID!) {
    order(id: $id) {
      id
      name
      note
      customer {
        displayName
        defaultEmailAddress {
          emailAddress
        }
        defaultPhoneNumber {
          phoneNumber
        }
      }
    }
  }
`;