# User Profile

## About

A service that is responsible for providing and storing User profile info. With the users National Registration id stores contact info and preferred locale. Additional responsibility is a verification process of email and mobile phone.
The user-profile table is not prepopulated with everyone in Iceland, therefore due to multiple onboarding-flows the user-profile can be created under a variety of circumstances, you will see the findOrCreateUserProfile method a variety of places in this project's code.

## Quickstart

Simply run these two commands:

```
yarn dev-init services-user-profile
yarn dev services-user-profile
```

They are a quick alias for running the commands below.

### Initial setup

First, make sure you have docker, then run:

```bash
yarn dev-services services-user-profile
```

Then run the migrations:

```bash
yarn nx run services-user-profile:migrate
```

You can serve this service locally by running:

```bash
yarn start services-user-profile
```

Api open api specs will now be accessible at

```bash
http://localhost:3366/
```

## Getting started

```bash
yarn start services-user-profile
```

## Notification metrics

The nightly profile collector reports the number of profile rows with all notification
channels disabled (`document_notifications`, `email_notifications` and
`sms_notifications`). Both `false` and `NULL` count as disabled. The metric is
controlled by ConfigCat and is off by default; while off, the collector reports
no metrics at all rather than a zero value. It counts rows present in
`user_profile`; users without a profile row are not included.

## Code owners and maintainers

- [Norda](https://github.com/orgs/island-is/teams/norda/members)
- [Júní](https://github.com/orgs/island-is/teams/juni/members)
  .
