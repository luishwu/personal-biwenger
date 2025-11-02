require('dotenv').config();
const axios = require('axios');

class BiwengerCurrentRoundAPI {
    constructor() {
        this.baseURL = 'https://biwenger.as.com/api/v2';
        this.token = null;
        this.leagueId = process.env.LEAGUE_ID;
        this.userId = process.env.USER_ID;
    }

    async login() {
        try {
            const response = await axios.post(`${this.baseURL}/auth/login`, {
                email: process.env.BIWENGER_EMAIL,
                password: process.env.BIWENGER_PASSWORD
            });
            this.token = response.data.token;
            return true;
        } catch (error) {
            console.error('Login failed:', error.message);
            return false;
        }
    }

    async getRoundData() {
        if (!this.token) {
            console.error('Not logged in. Please login first.');
            return null;
        }

        try {
            const response = await axios.get(`${this.baseURL}/rounds/league/4494`, {
                params: {
                    offset: 0
                },
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'X-League': this.leagueId,
                    'X-User': this.userId,
                    'X-Lang': 'en',
                    'Content-Type': 'application/json; charset=utf-8',
                    'Accept': 'application/json, text/plain, */*',
                    'X-Version': '629'
                }
            });

            if (!response.data?.data) {
                console.error('Could not get rounds data');
                return null;
            }

            return response.data.data; // this is an array of rounds
        } catch (error) {
            console.error('Failed to get round data:', error.message);
            if (error.response?.data) {
                console.error('Error details:', JSON.stringify(error.response.data, null, 2));
            }
            return null;
        }
    }

    async displayRoundPointsAndPosition() {
        console.log('\n=== Team Lineups ===\n');
        
        const data = await this.getRoundData();
        const teams = data?.league?.standings || [];

        if (teams.length === 0) {
            console.log('No team data available.');
            return;
        }

        const lineups = teams.map(team => team.lineup);

        console.log(JSON.stringify(lineups, null, 2));
    }
}

async function main() {
    const api = new BiwengerCurrentRoundAPI();
    const loggedIn = await api.login();
    
    if (loggedIn) {
        await api.displayRoundPointsAndPosition();
    } else {
        console.log('Failed to login. Please check your credentials in the .env file.');
    }
}

main().catch(console.error);
