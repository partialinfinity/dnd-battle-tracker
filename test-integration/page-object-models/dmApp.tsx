import DndBattleTracker from './dndBattleTracker';
import App from '../../src/components/app/App';
import CreateCreatureForm from './createCreatureForm';
import CreatureToolbar from './creatureToolbar';
import MenuTool from './menuTool';
import StatusTool from './statusTool';
import HpTool from './hpTool';
import InitiativeTool from './initiativeTool';
import ConditionsTool from './conditionsTool';
import SpellcastingTool from './spellcastingTool';
import BattleToolbar from './battleToolbar';
import AcTool from './acTool';
import Alert from './alert';
import SelectTool from './selectTool';
import SelectionBar from './selectionBar';

function TestDmApp() {
  return <App />;
}

export default class DmApp extends DndBattleTracker {
  alert: Alert;
  selectionBar: SelectionBar;
  battleToolbar: BattleToolbar;
  spellcastingTool: SpellcastingTool;
  conditionsTool: ConditionsTool;
  initiativeTool: InitiativeTool;
  acTool: AcTool;
  hpTool: HpTool;
  selectTool: SelectTool;
  statusTool: StatusTool;
  menuTool: MenuTool;
  creatureToolbar: CreatureToolbar;
  createCreatureForm: CreateCreatureForm;
  constructor() {
    super(<TestDmApp />);
    this.createCreatureForm = new CreateCreatureForm(this.user);
    this.creatureToolbar = new CreatureToolbar(this.user);
    this.menuTool = new MenuTool(this.user);
    this.statusTool = new StatusTool(this.user);
    this.selectTool = new SelectTool(this.user);
    this.hpTool = new HpTool(this.user);
    this.acTool = new AcTool(this.user);
    this.initiativeTool = new InitiativeTool(this.user);
    this.conditionsTool = new ConditionsTool(this.user);
    this.spellcastingTool = new SpellcastingTool(this.user);
    this.battleToolbar = new BattleToolbar(this.user);
    this.alert = new Alert(this.user);
    this.selectionBar = new SelectionBar(this.user);
  }
}
