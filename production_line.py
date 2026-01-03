import os, random, time, threading
import sys
import queue
import variables    
from variables import materials, forming_queue, forming_prod
from variables import cnc_queue, cnc_prod
from variables import buffing_queue, buffing_prod
from variables import completed
from variables import forming_min, forming_max
from variables import cnc_min, cnc_max
from variables import buffing_min, buffing_max

TICK_INTERVAL = 0.1  # Update every 0.1 seconds
is_running = False
simulation_thread = None
start_time = None

def advance(delta_time_minutes):
    """Advance simulation by delta_time_minutes"""
    global materials, forming_queue, forming_prod
    global cnc_queue, cnc_prod
    global buffing_queue, buffing_prod
    global completed

    # Materials supply (units per minute)
    incoming = materials * delta_time_minutes
    forming_queue += incoming

    # Forming (units per minute)
    forming_rate = random.randint(forming_min, forming_max)
    forming_rate = forming_rate * delta_time_minutes
    forming_prod = min(forming_rate, forming_queue)
    forming_queue -= forming_prod
    cnc_queue += forming_prod

    # CNC (units per minute)
    cnc_rate = random.randint(cnc_min, cnc_max)
    cnc_rate = cnc_rate * delta_time_minutes
    cnc_prod = min(cnc_rate, cnc_queue)
    cnc_queue -= cnc_prod
    buffing_queue += cnc_prod

    # Buffing (units per minute)
    buffing_rate = random.randint(buffing_min, buffing_max)
    buffing_rate = buffing_rate * delta_time_minutes
    buffing_prod = min(buffing_rate, buffing_queue)
    buffing_queue -= buffing_prod
    completed += buffing_prod

def make_box(title, queue, width=30, label="Queue"):
    top = "┌" + "─" * (width - 2) + "┐"
    inner = f"{label}: {queue}"
    stats = f"│{inner:^{width-2}}│"
    name  = f"│{title:^{width-2}}│"
    bottom = "└" + "─" * (width - 2) + "┘"
    return [top, stats, name, bottom]

def make_counter_box(title, value, width=30, label=None):
    label = label or title
    top = "┌" + "─" * (width - 2) + "┐"
    inner = f"{label}: {value}"
    stats = f"│{inner:^{width-2}}│"         
    name  = f"│{title:^{width-2}}│"
    bottom = "└" + "─" * (width - 2) + "┘"
    return [top, stats, name, bottom]


def render():
    forming_box = make_box("Forming", int(forming_queue) , width=30)
    cnc_box = make_box("CNC", int(cnc_queue) , width=30)
    buffing_box = make_box("Buffing", int(buffing_queue) , width=30)
    completed_box = make_counter_box("Completed", int(completed), width=30)
    
    elapsed_time = variables.elapsed_time
    elapsed_minutes = elapsed_time / 60.0
    elapsed_str = f"{elapsed_minutes:.1f}" if elapsed_minutes < 60 else f"{elapsed_time // 60}m {elapsed_time % 60}s"
                       
    print(f"\nElapsed Time: {elapsed_str} ({elapsed_time}s)\n")
    print(f"\nRates (units/min):\n")
    print(f"Forming : {forming_min}/{forming_max}")
    print(f"CNC: {cnc_min}/{cnc_max}")
    print(f"Buffing: {buffing_min}/{buffing_max}\n")
    print(f"\nMaterials supplied per minute: {materials}\n")
    status = "RUNNING" if is_running else "STOPPED"
    print(f"Status: {status}\n")
    for lines in zip(forming_box, cnc_box, buffing_box, completed_box):
        print("  ->  ".join(lines))

def clear():
    os.system("cls" if os.name == "nt" else "clear")

def simulation_loop():
    """Main simulation loop that runs continuously"""
    global start_time
    last_time = time.time()
    
    while is_running:
        current_time = time.time()
        delta_time = current_time - last_time
        delta_time_minutes = delta_time / 60.0  # Convert to minutes
        
        advance(delta_time_minutes)
        
        # Update elapsed time
        if start_time:
            variables.elapsed_time = int(current_time - start_time)
        
        last_time = current_time
        time.sleep(TICK_INTERVAL)

def do_start():
    """Start the simulation"""
    global is_running, simulation_thread, start_time, elapsed_time
    
    if not is_running:
        is_running = True
        if start_time is None:
            start_time = time.time()
            elapsed_time = 0
        else:
            # Resume from where we left off
            start_time = time.time() - elapsed_time
        
        simulation_thread = threading.Thread(target=simulation_loop, daemon=True)
        simulation_thread.start()
        print("Simulation started. Press 'stop' to pause.")

def do_stop():
    """Stop the simulation"""
    global is_running
    
    if is_running:
        is_running = False
        print("Simulation stopped.")

def do_show():
    clear()
    render()

def settings():
    global materials
    global forming_min, forming_max, cnc_min, cnc_max, buffing_min, buffing_max

    while True:
        print("\n--- SETTINGS MENU ---")
        print("1) Adjust materials per minute")
        print("2) Adjust station min/max outputs (units/min)")
        print("3) Back\n")

        choice = input("Select an option (1-3): ").strip().lower()
        if choice in ("3", "back"):
            break

        # Adjust materials
        elif choice in ("1", "materials", "m"):
            inp = input(f"Enter new materials per minute (current: {materials}): ").strip().lower()
            try:
                val = int(inp)
                if val > 0:
                    materials = val
                    print(f"Materials per minute set to {materials}.")
                else:
                    print("Please enter a positive integer.")
            except ValueError:
                print("Invalid input.")

        # Adjust station min/max
        elif choice in ("2", "station", "s"):
            print("\nChoose station to adjust:")
            print("1) Forming")
            print("2) CNC")
            print("3) Buffing")
            print("4) Back\n")

            station_choice = input("Select a station (1-4): ").strip().lower()
            if station_choice in ("4", "back"):
                continue

            if station_choice == "1":
                station_name = "Forming"
                min_var, max_var = "forming_min", "forming_max"
                cur_min, cur_max = forming_min, forming_max
            elif station_choice == "2":
                station_name = "CNC"
                min_var, max_var = "cnc_min", "cnc_max"
                cur_min, cur_max = cnc_min, cnc_max
            elif station_choice == "3":
                station_name = "Buffing"
                min_var, max_var = "buffing_min", "buffing_max"
                cur_min, cur_max = buffing_min, buffing_max
            else:
                print("Invalid choice.")
                continue

            print(f"\nAdjusting {station_name} (current min/max: {cur_min}/{cur_max} units/min)")
            try:
                new_min = int(input(f"Enter new MIN for {station_name} (units/min): ").strip())
                new_max = int(input(f"Enter new MAX for {station_name} (units/min): ").strip())
                if new_min > 0 and new_max >= new_min:
                    globals()[min_var] = new_min
                    globals()[max_var] = new_max
                    print(f"{station_name} range set to {new_min}-{new_max} units/min.")
                else:
                    print("Invalid range. MAX must be ≥ MIN and both > 0.")
            except ValueError:
                print("Invalid input. Please enter integers.")
        else:
            print("Invalid choice. Try again.")


def do_reset():
    global materials, forming_queue, forming_prod, cnc_queue, cnc_prod
    global buffing_queue, buffing_prod, completed, start_time, is_running
    import variables
    
    # Stop simulation if running
    if is_running:
        do_stop()
        time.sleep(0.2)  # Give thread time to stop
    
    materials = 30      
    forming_queue = forming_prod = 0
    cnc_queue = cnc_prod = 0
    buffing_queue = buffing_prod = 0
    completed = 0
    variables.elapsed_time = 0
    start_time = None
    clear()
    render()


def parse_cmd(s: str):
    parts = s.strip().split()
    if not parts:
        return ("noop", None)
    cmd = parts[0].lower()
    arg = parts[1] if len(parts) > 1 else None
    return (cmd, arg)

# Input queue for non-blocking input
input_queue = queue.Queue()
input_ready = threading.Event()

def input_thread():
    """Thread that continuously reads input and puts it in the queue"""
    while True:
        try:
            # This will block, but that's OK in a separate thread
            line = input()
            input_queue.put(line.strip().lower())
            input_ready.set()
        except (EOFError, KeyboardInterrupt):
            input_queue.put("quit")
            input_ready.set()
            break
        except:
            break

def handle_command(raw):
    """Handle a command"""
    global is_running
    
    if raw in ("start",):
        do_start()
    elif raw in ("stop", "s"):
        if is_running:
            do_stop()
            do_show()
            print("\nType [start | stop | show (sh) | reset (rs) | quit (q) | settings (set)]")
    elif raw in ("show", "sh"):
        do_show()
    elif raw in ("reset", "rs"):
        do_reset()
    elif raw in ("quit", "exit", "q"):
        if is_running:
            do_stop()
            time.sleep(0.2)
        return False  # Signal to exit
    elif raw in ("settings", "set"):
        if is_running:
            do_stop()
        settings()
        do_show()
    else:
        if not is_running:  # Only show error when not running
            print("Unknown command. Type [start | stop | show (sh) | reset (rs) | quit (q) | settings (set)]")
    return True  # Continue running

if __name__ == "__main__":
    # Start input thread
    input_thread_handle = threading.Thread(target=input_thread, daemon=True)
    input_thread_handle.start()
    
    do_show()  
    print("\nType [start | stop | show (sh) | reset (rs) | quit (q) | settings (set)]")
    print("Tip: You can type 'stop' or 's' at any time, even while running!")
    print("     Or press Ctrl+C to stop immediately")
    
    try:
        while True:
            if is_running:
                # While running, check for input from queue
                try:
                    raw = input_queue.get_nowait()
                    if not handle_command(raw):
                        break
                except queue.Empty:
                    pass
                
                # Update display while running
                time.sleep(0.5)
                clear()
                render()
                print("\n[Running... Type 'stop' or 's' and press Enter to stop | Ctrl+C to stop immediately]")
            else:
                # When stopped, wait for input from queue
                try:
                    raw = input_queue.get(timeout=0.5)
                    if not handle_command(raw):
                        break
                except queue.Empty:
                    # Show prompt when waiting
                    pass
    except KeyboardInterrupt:
        print("\n\nStopping simulation...")
        if is_running:
            do_stop()
        print("Exiting.")