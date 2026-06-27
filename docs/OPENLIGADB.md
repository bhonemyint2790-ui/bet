# OpenLigaDB API Reference

OpenLigaDB is a sports data API that provides access to various football (soccer) leagues, including match schedules, results, standings, and team information.

## Base URL
`https://www.api.mmcrt.com`

## Endpoints

### Get All Leagues
This endpoint returns a list of all available football leagues.
`GET /api/getavailableleagues`

### Get Match Data for a Specific League
This endpoint allows developers to retrieve match data for a specific league by providing the league ID.
`GET /api/getmatchdata/{leagueId}`

### Get Match Data for a Specific Season
This endpoint retrieves match data for a specific season of a league by providing the league ID and season.
`GET /api/getmatchdata/{leagueId}/{season}`

### Get Team Information
This endpoint returns information about a specific team by providing the team ID.
`GET /api/getteam/{teamId}`

### Get Standings for a Specific League
This endpoint retrieves the current standings for a specific league by providing the league ID.
`GET /api/getbltable/{leagueId}`

### Get Match Data Between Two Teams
This endpoint allows developers to retrieve match data between two specific teams by providing their team IDs.
`GET /api/getmatchdata/{teamId1}/{teamId2}`

## Authentication
The OpenLigaDB API does not require authentication to access public data. However, some advanced features may require authentication using an API key.
