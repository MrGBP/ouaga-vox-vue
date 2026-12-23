import { describe, expect, it } from 'bun:test';
import { CHAR_CHECKS } from './mockData.ts';

describe('filtre « Logement entier » ou « Chambre »', () => {
  const home = { id: 'h', type: 'maison_villa_meublee' };
  const room = { id: 'r', type: 'chambre_meublee', parent_id: 'h' };
  const standaloneRoom = { id: 's', type: 'chambre_meublee' };
  it('classe les chambres d’un logement et les chambres isolées dans « Chambre »', () => {
    expect([home, room, standaloneRoom].filter(CHAR_CHECKS.unit_room).map(p => p.id)).toEqual(['r', 's']);
  });
  it('ne garde que les logements dans « Logement entier »', () => {
    expect([home, room, standaloneRoom].filter(CHAR_CHECKS.unit_entire).map(p => p.id)).toEqual(['h']);
  });
});
