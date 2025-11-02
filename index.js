require('dotenv').config();
const axios = require('axios');

class BiwengerAPI {
    constructor() {
        this.baseURL = 'https://biwenger.as.com/api/v2';
        this.token = null;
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

    async getTeamDetails(teamName) {
        if (!this.token) {
            console.error('Not logged in. Please login first.');
            return null;
        }

        try {
            // Search for a specific team using the exact endpoint
            // Query the specific league by id. Using the league-id path + q should
            // return the matching teams (and keeps the authenticated user's team)
            const leagueId = process.env.LEAGUE_ID;
            const response = await axios.get(`${this.baseURL}/league/${leagueId}`, {
                params: {
                    // Request all fields to match the working example
                    include: 'all',
                    q: teamName,
                    fields: '*,standings,tournaments,group,settings(description)'
                },
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'X-League': process.env.LEAGUE_ID,
                    'X-User': process.env.USER_ID,
                    'X-Lang': 'en',
                    'Content-Type': 'application/json; charset=utf-8',
                    'Accept': 'application/json, text/plain, */*',
                    'X-Version': '629'
                }
            });
            
            if (!response.data) {
                console.error('Could not fetch league data');
                return null;
            }

            // Normalize payload: some responses are wrapped as { status, data: { ... } }
            // while others may return the payload directly in response.data
            const payload = response.data.data || response.data;

            if (!payload) {
                console.error('Empty payload from league endpoint');
                return null;
            }

            // If standings are missing, log raw payload once to help debug
            if (!payload.standings) {
                console.log('Raw league payload (no standings field):', JSON.stringify(payload, null, 2));
            }

            // Return an object with a `data` property so searchTeam can use response.data.standings
            return { data: payload };
        } catch (error) {
            console.error('Failed to get league teams:', error.message);
            console.error('Error details:', error.response?.data || 'No additional details');
            if (error.response?.status === 401) {
                console.error('Authentication failed. Please check your credentials.');
            }
            return null;
        }
    }

    async searchTeam(teamNames) {
        // Split team names by comma and trim whitespace
        const searchTerms = teamNames.split(',').map(name => name.trim());
        
        console.log('\n=== Team Details ===\n');

        // Collect all matching teams from individual API calls
        const allTeams = [];
        
        // Make an API call for each team
        for (const teamName of searchTerms) {
            const response = await this.getTeamDetails(teamName);
            if (response?.data?.standings) {
                // Find the exact team we're looking for in this response
                const matchingTeam = response.data.standings.find(team => 
                    (team.name || '').toLowerCase().includes(teamName.toLowerCase())
                );
                if (matchingTeam) {
                    allTeams.push(matchingTeam);
                }
            }
        }

        // Sort teams by position
        const matchingTeams = allTeams.sort((a, b) => (a.position || 0) - (b.position || 0));

        if (matchingTeams.length === 0) {
            console.log('No teams found.');
            return;
        }

        // Convert data for table display
        // Create object with Rank as the key to hide the index column
        const tableData = {};
        matchingTeams.forEach((team, index) => {
            tableData[`#${index + 1}`] = {
                'Pos': team.position || '?',
                'Team': team.name,
                'Points': team.points || 0,
                'Team Value(M)': (team.teamValue / 1000000).toFixed(2),
                'Size': team.teamSize || '-',
                'Δ Value(M)': (team.teamValueInc / 1000000).toFixed(2)
            };
        });

        console.table(tableData);
    }
    
    async compareTeams() {
        const response = await this.getLeagueTeams();
        if (!response || !response.data || !response.data.standings) return;

        const teams = response.data.standings;
        console.log(`\n=== Team Comparison (Total participants: ${response.data.participants}) ===\n`);
        
        teams.forEach((team) => {
            const valueInMillions = (team.teamValue / 1000000).toFixed(2);
            const lastPosition = team.lastPositions[team.lastPositions.length - 1];
            const positionChange = lastPosition - team.position;
            const changeSymbol = positionChange > 0 ? '↑' : positionChange < 0 ? '↓' : '=';
            
            console.log(`${team.position}. ${team.name}`);
            console.log(`   Points: ${team.points}`);
            console.log(`   Team Value: ${valueInMillions}M`);
            console.log(`   Team Size: ${team.teamSize} players`);
            console.log(`   Position Change: ${changeSymbol} ${Math.abs(positionChange)} positions`);
            console.log(`   Value Change: ${(team.teamValueInc / 1000000).toFixed(2)}M`);
            console.log('');
        });
    }
}

async function main() {
    const api = new BiwengerAPI();
    const loggedIn = await api.login();
    
    if (loggedIn) {
        // Get command line arguments
        const teamName = process.argv.slice(2).join(' ').trim();
        
        if (teamName) {
            await api.searchTeam(teamName);
        } else {
            console.log('Please provide a team name to search for.');
        }
    } else {
        console.log('Failed to login. Please check your credentials in the .env file.');
    }
}

main().catch(console.error);