function mzDemographicRequireOwner_() {
  const email = String(
    Session.getActiveUser().getEmail() || ''
  ).trim().toLowerCase();

  const owner = String(
    Session.getEffectiveUser().getEmail() || ''
  ).trim().toLowerCase();

  if (!email || !owner || email !== owner) {
    throw new Error('Access denied.');
  }
}

function mzDemographicBaseline_() {
  return [
    {id:'ADMIN2025',year:2025,population:568013,
     coverage:'municipal',source:'NSIA - supplied estimate',
     status:'PROVISIONAL'},
    {id:'CITY2026',year:2026,population:538666,
     coverage:'city proper',source:'Supplied projection',
     status:'PROVISIONAL'},
    {id:'URBAN2026',year:2026,population:662560,
     coverage:'urban area',source:'Supplied urban estimate',
     status:'PROVISIONAL'},
    {id:'METRO2026',year:2026,population:709000,
     coverage:'agglomeration',source:'Supplied metro estimate',
     status:'PROVISIONAL'},
    {id:'HIST1979',year:1979,population:103372,
     coverage:'historical',source:'Supplied census reference',
     status:'PROVISIONAL'}
  ];
}

function mzDemographicDistricts_() {
  return Array.from({length:12},function(_,i){
    return {
      id:'NAHIA-'+String(i+1).padStart(2,'0'),
      number:i+1,
      population:null,
      areaKm2:null,
      households:null,
      dwellings:null,
      roadKm:null,
      drainageKm:null,
      greenM2:null,
      wasteTonnesDay:null,
      developmentBudget:null,
      revenue:null,
      status:'MISSING',
      source:'',
      referenceYear:null
    };
  });
}

function mzDemographicDashboard() {
  mzDemographicRequireOwner_();

  return {
    baseline:mzDemographicBaseline_(),
    municipalAreaKm2:83,
    areaStatus:'PROVISIONAL',
    historicalDwellings:77615,
    districts:mzDemographicDistricts_(),
    indicators:{
      population:568013,
      density:568013/83,
      districtCount:12,
      verifiedDistrictCount:0
    },
    notice:'All supplied estimates require verification.'
  };
}

function mzDemographicForecast(input) {
  mzDemographicRequireOwner_();

  input=input||{};

  const population=Number(input.population);
  const growth=Number(input.growth);
  const years=Number(input.years);

  if(!Number.isFinite(population)||population<=0||
     population>100000000||
     !Number.isFinite(growth)||growth<-10||growth>15||
     !Number.isInteger(years)||years<1||years>30){
    throw new Error('Invalid forecast parameters.');
  }

  return Array.from({length:years+1},function(_,i){
    return {
      yearOffset:i,
      population:Math.round(
        population*Math.pow(1+growth/100,i)
      ),
      status:'SCENARIO'
    };
  });
}

function mzDemographicServiceIndicators(input) {
  mzDemographicRequireOwner_();

  input=input||{};

  const p=Number(input.population);
  const area=Number(input.areaKm2);
  const budget=Number(input.budget);
  const waste=Number(input.wasteKgPerson);
  const green=Number(input.greenM2Person);

  if(![p,area,budget,waste,green].every(Number.isFinite)||
     p<=0||area<=0||budget<0||waste<0||green<0){
    throw new Error('Invalid planning parameters.');
  }

  return {
    density:p/area,
    budgetPerPerson:budget/p,
    wasteTonnesDay:p*waste/1000,
    greenHectares:p*green/10000,
    status:'SCENARIO'
  };
}

function mzDemographicOpen() {
  mzDemographicRequireOwner_();

  return HtmlService
    .createHtmlOutputFromFile('MazarDemographicIntelligence')
    .setTitle('Municipal Demographic Intelligence');
}