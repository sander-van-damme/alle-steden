// A native slider indexes familiar kilometre values. Short trips get most of
// the travel; the companion number input can still enter any whole kilometre.
const steps = (start, end, by) => Array.from({length:(end-start)/by+1},(_,i)=>start+i*by);
export const maximumItineraryKm = 500;
export const coarseItineraryKm = 200;
export const minimumItineraryMaxKm = 2;
export const itineraryDistanceSteps = Object.freeze([
  ...steps(0,30,1), ...steps(35,100,5), ...steps(110,coarseItineraryKm,10),
  ...steps(coarseItineraryKm+25,maximumItineraryKm,25),
]);
export function sliderIndexForKm(km, distances = itineraryDistanceSteps) {
  return distances.reduce((best,value,index)=>
    Math.abs(value-km)<Math.abs(distances[best]-km)?index:best,0);
}

export const walkingDistanceSteps = Object.freeze(steps(0, 40, 1));
export const distanceStepsFor = mode => mode === 'walk' ? walkingDistanceSteps : itineraryDistanceSteps;

// The single target slider keeps kilometre precision for ordinary day rides.
const cyclingTargetSteps = Object.freeze([...steps(2,60,1), ...itineraryDistanceSteps.filter(km=>km>60)]);
export const targetDistanceStepsFor = mode => mode === 'walk' ? walkingDistanceSteps.slice(2) : cyclingTargetSteps;
