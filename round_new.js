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
            // Collect all teams using offset pagination
            let allTeams = [];
            const teamsPerPage = 25;
            let currentOffset = 0;
            let hasMore = true;

            while (hasMore) {
                console.log(`Fetching teams with offset ${currentOffset}...`);
                const response = await axios.get(`${this.baseURL}/rounds/league/4493`, {
                    params: {
                        offset: currentOffset,
                        limit: teamsPerPage,
                        callback: 'jsonp_47468811'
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

                if (response.data?.data?.league?.standings) {
                    const teams = response.data.data.league.standings;
                    allTeams = allTeams.concat(teams);
                    console.log(`Fetched ${teams.length} teams. Total: ${allTeams.length}`);
                    
                    if (teams.length < teamsPerPage) {
                        hasMore = false;
                    } else {
                        currentOffset += teamsPerPage;
                    }
                } else {
                    hasMore = false;
                }

                // Add a small delay between requests to avoid rate limiting
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            return {
                standings: allTeams
            };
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

        // Store standings in a file for future use
        const fs = require('fs');
        fs.writeFileSync('round_standings.json', JSON.stringify(data.standings, null, 2));
        console.log('Stored standings data in round_standings.json');

        // Display summary in chunks to avoid console overflow
        const roundStandings = data.roundData?.data?.league?.standings || [];
        const leagueStandings = data.standings;

        // Process and display the data
        console.log('\n=== Round Summary ===\n');
        
        // Create a map of round data by team ID
        const roundDataMap = new Map(roundStandings.map(team => [team.id, team]));

        // Create a structured summary of the round data for all teams
        const roundSummary = leagueStandings
            .filter((team, index, self) => self.findIndex(t => t.id === team.id) === index)
            .map(team => {
                const roundTeam = roundDataMap.get(team.id);
                const lineup = roundTeam?.lineup || {};
                return {
                    position: team.position,
                    name: team.name,
                    points: team.points,
                    positionInc: team.positionInc || '-',
                    roundPoints: team.lineup?.points || '-',
                    roundPosition: team.lineup?.position || '-',
                    teamValue: (team.teamValue / 1000000).toFixed(2) + 'M',
                    valueChange: (team.teamValueInc / 1000000).toFixed(2) + 'M'
                };
            });

        // Sort by league position
        roundSummary.sort((a, b) => a.position - b.position);

        // Filter and display only specific teams
        const teamsToShow = ["Dolanuma", "Antitebas FC", "Frantastike F. C.", "Soytuano FC", "Pedja8", "David Carrasco", "Iván CR"];
        const filteredTeams = roundSummary.filter(team => teamsToShow.includes(team.name));
        console.log('\n=== Selected Teams ===\n');
        console.table(filteredTeams);
        
        const teamsWithLineup = roundStandings.filter(team => team.lineup?.count).length;
        const totalTeams = leagueStandings.length;
        console.log(`\nTeams with active lineup: ${teamsWithLineup} out of ${totalTeams} total teams`);
        
        if (teamsWithLineup > 0) {
            console.log('\nTop 10 teams by points in current round:');
            roundStandings
                .filter(team => team.lineup?.count)
                .sort((a, b) => b.lineup.points - a.lineup.points)
                .slice(0, 10)
                .forEach(team => {
                    console.log(`${team.lineup.position}. ${team.name} - ${team.lineup.points} points (${team.lineup.type})`);
                });
        }
        
        return leagueStandings;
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