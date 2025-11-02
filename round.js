require('dotenv').config();
const axios = require('axios');

class BiwengerRoundAPI {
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
            // First get the current round number
            const roundResponse = await axios.get(`${this.baseURL}/competitions/la-liga/data`, {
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

            console.log('Round data:', JSON.stringify(roundResponse.data, null, 2));

            // Then get the league data with round information
            const response = await axios.get(`${this.baseURL}/league/${this.leagueId}`, {
                params: {
                    round: roundResponse.data?.data?.round,
                    include: 'all,lineups',
                    fields: '*,standings(*,lineup(*,points,position,type,captain))'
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

            if (!response.data?.data?.standings) {
                console.error('Could not get standings data');
                return null;
            }

            return response.data.data;
        } catch (error) {
            console.error('Failed to get round data:', error.message);
            if (error.response?.data) {
                console.error('Error details:', JSON.stringify(error.response.data, null, 2));
            }
            return null;
        }
    }

    async getAllRoundData() {
        console.log('\n=== Current Round Data ===\n');
        
        const data = await this.getRoundData();
        if (!data || !data.standings) {
            console.log('No round data available.');
            return null;
        }

        // Debug: Log the first team's data to see the structure
        console.log('Sample team data:', JSON.stringify(data.standings[0], null, 2));

        // Process and display the data
        console.log('\n=== Round Summary ===\n');
        
        // Create a structured summary of the round data
        const roundSummary = data.standings
            .filter((team, index, self) => self.findIndex(t => t.id === team.id) === index)
            .map(team => {
                // Every team should have a lineup object
                return {
                    position: team.position,
                    name: team.name,
                    points: team.points,
                    roundPoints: team.lineup?.points || 0,
                    roundPosition: team.lineup?.position || '-',
                    teamValue: (team.teamValue / 1000000).toFixed(2) + 'M',
                    valueChange: (team.teamValueInc / 1000000).toFixed(2) + 'M',
                    formation: team.lineup?.type || '-',
                    captain: team.lineup?.captain?.id || '-'
                };
            });

        // Sort by round position (if available) or league position
        roundSummary.sort((a, b) => {
            if (a.roundPosition === '-' && b.roundPosition === '-') return a.position - b.position;
            if (a.roundPosition === '-') return 1;
            if (b.roundPosition === '-') return -1;
            return a.roundPosition - b.roundPosition;
        });

        console.table(roundSummary);
        
        const teamsWithLineup = roundSummary.filter(team => team.roundPoints > 0).length;
        console.log(`\nTeams with lineup: ${teamsWithLineup} out of ${data.participants} total teams`);
        
        return data.standings;
    }
}

async function main() {
    const api = new BiwengerRoundAPI();
    const loggedIn = await api.login();
    
    if (loggedIn) {
        await api.getAllRoundData();
    } else {
        console.log('Failed to login. Please check your credentials in the .env file.');
    }
}

main().catch(console.error);